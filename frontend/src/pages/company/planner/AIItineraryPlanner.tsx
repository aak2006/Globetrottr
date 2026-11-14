import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertBanner, ApprovalBadge, Button, Card, Modal, Spinner, buttonStyles } from '../../../components/ui'
import { tripsService } from '../../../services/tripsService'
import { formatDateRange } from '../../../lib/trips'
import type { Activity, ApprovalStatus, ItineraryOption, ItineraryStyle } from '../../../types'
import ActivityFormModal from './ActivityFormModal'
import ConfirmModal from './ConfirmModal'
import DayCard from './DayCard'
import OptionCard from './OptionCard'
import StageStepper from './StageStepper'
import type { PlannerStage } from './StageStepper'
import { themeFor } from './styleTheme'

const ORDER: ItineraryStyle[] = ['relaxed', 'balanced', 'adventure']

const omit = (record: Record<string, ItineraryOption>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([k]) => k !== key))

const byStart = (a: Activity, b: Activity) => (a.start_time ?? '99:99').localeCompare(b.start_time ?? '99:99')

/**
 * AI Itinerary Planner: one page for the whole company workflow.
 * 1. Generate itineraries (AI/ML)  2. Review and edit  3. Approve and publish
 * Runs on the AI/ML output contract (types/index.ts, mocks/index.ts); approval updates the
 * same trip records the Company Dashboard and traveller recommendations read.
 */
export default function AIItineraryPlanner() {
  const { tripId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const qc = useQueryClient()

  const trip = useQuery({ queryKey: ['trip', tripId], queryFn: () => tripsService.fetchTrip(tripId) })
  const opts = useQuery({ queryKey: ['options', tripId], queryFn: () => tripsService.fetchTripOptions(tripId) })

  // Unsaved edits per option, kept while moving between stages
  const [drafts, setDrafts] = useState<Record<string, ItineraryOption>>({})
  const [activeStyle, setActiveStyle] = useState<ItineraryStyle>('balanced')
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'info' | 'warning' | 'error'; message: string } | null>(null)

  // Modals
  const [form, setForm] = useState<{ activity: Activity | null; day: number } | null>(null)
  const [removing, setRemoving] = useState<{ activity: Activity; day: number } | null>(null)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [decision, setDecision] = useState<{ option: ItineraryOption; status: ApprovalStatus } | null>(null)
  const [previewing, setPreviewing] = useState<ItineraryOption | null>(null)

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['options', tripId] })
    qc.invalidateQueries({ queryKey: ['trip-summaries'] })
  }

  const generate = useMutation({
    mutationFn: (regenerate: boolean = false) => tripsService.generateOptions(tripId, regenerate),
    onSuccess: () => {
      setDrafts({})
      setConfirmRegenerate(false)
      refresh()
      setFeedback({ variant: 'success', message: 'Three itineraries are ready. Review and edit them next.' })
    },
    onError: (err) =>
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : "Couldn't generate itineraries. Please try again.",
      }),
  })

  const save = useMutation({
    mutationFn: (option: ItineraryOption) => tripsService.saveOption(option),
    onSuccess: (saved) => {
      setDrafts((d) => omit(d, saved.option_id))
      refresh()
      setFeedback({ variant: 'success', message: 'Changes saved. This option is back to pending approval.' })
    },
    onError: (err) =>
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : "Couldn't save changes. Please try again.",
      }),
  })

  const decide = useMutation({
    mutationFn: ({ option, status }: { option: ItineraryOption; status: ApprovalStatus }) =>
      tripsService.setOptionStatus(option.trip_id || tripId, option.option_id, status),
    onSuccess: (updated) => {
      setDecision(null)
      refresh()
      setFeedback({
        variant: updated.status === 'approved' ? 'success' : 'warning',
        message:
          updated.status === 'approved'
            ? `${themeFor(updated.style).title} is approved and visible to travellers.`
            : `${themeFor(updated.style).title} was rejected. Travellers won't see it.`,
      })
    },
    onError: (err) =>
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : "Couldn't update the approval. Please try again.",
      }),
  })

  if (trip.isPending || opts.isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner label="Loading the planner" />
      </div>
    )
  }
  if (!trip.data) {
    return (
      <AlertBanner variant="error" title="Trip not found">
        <Link to="/company/dashboard" className="underline">
          Back to dashboard
        </Link>
      </AlertBanner>
    )
  }

  const t = trip.data
  const options = [...(opts.data ?? [])].sort((a, b) => ORDER.indexOf(a.style) - ORDER.indexOf(b.style))
  const hasOptions = options.length > 0
  const draftIds = Object.keys(drafts)

  const requested = params.get('stage') as PlannerStage | null
  const stage: PlannerStage = hasOptions ? (requested ?? 'review') : 'generate'
  const goTo = (s: PlannerStage) => {
    setFeedback(null)
    setParams({ stage: s })
    window.scrollTo({ top: 0 })
  }

  const pending = options.filter((o) => o.status === 'pending_approval').length
  const approved = options.filter((o) => o.status === 'approved')
  const stepState = {
    available: { generate: true, review: hasOptions, approve: hasOptions },
    done: {
      generate: hasOptions,
      review: hasOptions && draftIds.length === 0 && options.some((o) => o.status !== 'pending_approval'),
      approve: hasOptions && pending === 0,
    },
  }

  const masterCount = t.days.reduce((n, d) => n + d.activities.length, 0)
  const meta = [t.destination, `${t.days.length} ${t.days.length === 1 ? 'day' : 'days'}`, formatDateRange(t.start_date, t.end_date), t.group_size ? `${t.group_size} travellers` : null]
    .filter(Boolean)
    .join(' · ')

  // --- Review helpers ---
  const option = options.find((o) => o.style === activeStyle) ?? options[0]
  const shown = option ? drafts[option.option_id] ?? option : null
  const dirty = option ? option.option_id in drafts : false

  const updateDraft = (fn: (o: ItineraryOption) => ItineraryOption) => {
    if (!option) return
    setDrafts((d) => ({ ...d, [option.option_id]: fn(d[option.option_id] ?? option) }))
  }

  const saveActivity = (activity: Activity, targetDay: number) => {
    const editing = form?.activity
    updateDraft((o) => {
      const id = editing?.activity_id ?? `NEW_${Date.now()}`
      const next = { ...activity, activity_id: id }
      return {
        ...o,
        days: o.days.map((d) => {
          const others = d.activities.filter((a) => a.activity_id !== id)
          return { ...d, activities: d.day_number === targetDay ? [...others, next].sort(byStart) : others }
        }),
      }
    })
  }

  const removeActivity = () => {
    if (!removing) return
    updateDraft((o) => ({
      ...o,
      days: o.days.map((d) => ({ ...d, activities: d.activities.filter((a) => a.activity_id !== removing.activity.activity_id) })),
    }))
    setRemoving(null)
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Header: same pattern as the company dashboard */}
      <header>
        <p className="text-sm font-medium text-sage">AI itinerary planner</p>
        <h1 className="text-4xl">{t.title}</h1>
        <p className="mt-1 text-sm text-ink/70">{meta}</p>
      </header>

      <StageStepper current={stage} available={stepState.available} done={stepState.done} onSelect={goTo} />

      {feedback && <AlertBanner variant={feedback.variant}>{feedback.message}</AlertBanner>}

      {/* ---------- 1. GENERATE ---------- */}
      {stage === 'generate' && (
        <section className="space-y-6" aria-label="Generate itineraries">
          <Card className="space-y-4">
            <h2 className="text-2xl">✨ Generate itineraries</h2>
            <p className="text-sm text-ink/70">
              The AI reads your master itinerary ({masterCount} activities over {t.days.length} days) and drafts three
              versions: Relaxed, Balanced and Adventure. Fixed activities stay in every version.
            </p>

            {generate.isPending ? (
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <Spinner label="Generating itineraries" />
                <p className="text-sm text-ink/70">Drafting your three itineraries…</p>
              </div>
            ) : hasOptions ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => goTo('review')}>Continue to review →</Button>
                <Button variant="outline" onClick={() => setConfirmRegenerate(true)}>
                  Regenerate
                </Button>
              </div>
            ) : (
              <Button size="lg" onClick={() => generate.mutate(false)} disabled={masterCount === 0}>
                Generate itineraries
              </Button>
            )}
            {masterCount === 0 && !hasOptions && (
              <p className="text-sm text-flame-dark">This trip has no activities yet, so there is nothing to plan from.</p>
            )}
          </Card>

          {hasOptions && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {options.map((o) => (
                <OptionCard key={o.option_id} option={o} isSelected={false} onSelect={() => { setActiveStyle(o.style); goTo('review') }} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ---------- 2. REVIEW AND EDIT ---------- */}
      {stage === 'review' && option && shown && (
        <section className="space-y-5" aria-label="Review and edit">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {options.map((o) => (
              <OptionCard
                key={o.option_id}
                option={o}
                isSelected={o.option_id === option.option_id}
                hasDraft={o.option_id in drafts}
                onSelect={() => setActiveStyle(o.style)}
              />
            ))}
          </div>

          {/* Selected option bar: matches the selected card's colour, sticky under the navbar */}
          <div className={`sticky top-[84px] z-30 rounded-xl border p-4 shadow-sm sm:p-5 ${themeFor(option.style).bar}`}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl">
                    <span aria-hidden="true">{themeFor(option.style).icon}</span> {themeFor(option.style).title}
                  </h2>
                  <ApprovalBadge status={option.status} />
                </div>
                <p className="mt-1 line-clamp-2 max-w-2xl text-sm text-ink/70">
                  {dirty ? 'Unsaved changes. Saving sends this option back to pending approval.' : shown.summary}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {dirty ? (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => setDrafts((d) => omit(d, option.option_id))}>
                      Discard
                    </Button>
                    <Button size="sm" loading={save.isPending} onClick={() => save.mutate({ ...shown, status: 'pending_approval' })}>
                      Save changes
                    </Button>
                  </>
                ) : (
                  <Button size="sm" onClick={() => goTo('approve')}>
                    Continue to approval →
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {shown.days.map((day, i) => (
              <DayCard
                key={`${option.option_id}-${day.day_number}`}
                day={day}
                initiallyExpanded={i === 0}
                onEdit={(activity, d) => setForm({ activity, day: d })}
                onRemove={(activity, d) => setRemoving({ activity, day: d })}
                onAdd={(d) => setForm({ activity: null, day: d })}
              />
            ))}
          </div>
        </section>
      )}

      {/* ---------- 3. APPROVE AND PUBLISH ---------- */}
      {stage === 'approve' && (
        <section className="space-y-5" aria-label="Approve and publish">
          {draftIds.length > 0 && (
            <AlertBanner variant="warning" title="Unsaved edits">
              Save or discard your edits in Review and edit before approving{' '}
              {options.filter((o) => o.option_id in drafts).map((o) => themeFor(o.style).title).join(', ')}.
            </AlertBanner>
          )}

          <ul className="space-y-3">
            {options.map((o) => {
              const theme = themeFor(o.style)
              const hasDraft = o.option_id in drafts
              const count = o.days.reduce((n, d) => n + d.activities.length, 0)
              return (
                <li key={o.option_id} className={`rounded-xl border p-4 sm:p-5 ${theme.card} ${theme.cardIdle}`}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xl">
                          <span aria-hidden="true">{theme.icon}</span> {theme.title}
                        </h3>
                        <ApprovalBadge status={o.status} />
                      </div>
                      <p className="mt-1 text-sm text-ink/70">
                        {o.days.length} days · {count} activities
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setPreviewing(o)}>
                        Preview
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={hasDraft || o.status === 'rejected'}
                        onClick={() => setDecision({ option: o, status: 'rejected' })}
                      >
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        disabled={hasDraft || o.status === 'approved'}
                        onClick={() => setDecision({ option: o, status: 'approved' })}
                      >
                        {o.status === 'approved' ? 'Approved ✓' : 'Approve'}
                      </Button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {/* What travellers can see right now */}
          <Card variant={approved.length ? 'highlighted' : 'default'} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl">{approved.length ? 'Published to travellers' : 'Nothing published yet'}</h2>
              <p className="mt-1 text-sm text-ink/70">
                {approved.length
                  ? `${approved.map((o) => themeFor(o.style).title).join(', ')} ${approved.length === 1 ? 'is' : 'are'} visible in the traveller quiz results.`
                  : 'Approved options become visible to travellers straight away.'}
                {pending > 0 && ` ${pending} still waiting for a decision.`}
              </p>
            </div>
            <Link to="/company/dashboard" className={buttonStyles('outline', 'sm')}>
              Back to your trips
            </Link>
          </Card>
        </section>
      )}

      {/* ---------- MODALS ---------- */}
      <ActivityFormModal
        isOpen={Boolean(form)}
        onClose={() => setForm(null)}
        onSave={saveActivity}
        activity={form?.activity ?? null}
        dayNumber={form?.day ?? 1}
        availableDays={shown?.days.map((d) => d.day_number) ?? [1]}
      />

      <ConfirmModal
        isOpen={Boolean(removing)}
        title="Remove activity"
        confirmLabel="Remove"
        tone="dangerSolid"
        onConfirm={removeActivity}
        onClose={() => setRemoving(null)}
      >
        <p>
          Remove <strong>{removing?.activity.name}</strong> from Day {removing?.day}? You can still discard your edits
          before saving.
        </p>
      </ConfirmModal>

      <ConfirmModal
        isOpen={confirmRegenerate}
        title="Regenerate itineraries"
        confirmLabel="Regenerate"
        tone="dangerSolid"
        isLoading={generate.isPending}
        onConfirm={() => generate.mutate(true)}
        onClose={() => setConfirmRegenerate(false)}
      >
        <p>This replaces all three options. Your edits and approvals for this trip will be lost.</p>
      </ConfirmModal>

      <ConfirmModal
        isOpen={Boolean(decision)}
        title={decision?.status === 'approved' ? 'Approve itinerary' : 'Reject itinerary'}
        confirmLabel={decision?.status === 'approved' ? 'Approve' : 'Reject'}
        tone={decision?.status === 'approved' ? 'primary' : 'dangerSolid'}
        isLoading={decide.isPending}
        onConfirm={() => decision && decide.mutate(decision)}
        onClose={() => setDecision(null)}
      >
        <p>
          {decision?.status === 'approved'
            ? `Approve ${decision ? themeFor(decision.option.style).title : ''}? Travellers will be able to see and choose it.`
            : `Reject ${decision ? themeFor(decision.option.style).title : ''}? Travellers won't see it.`}
        </p>
      </ConfirmModal>

      <Modal
        isOpen={Boolean(previewing)}
        onClose={() => setPreviewing(null)}
        title={previewing ? `${themeFor(previewing.style).title}: traveller view` : 'Preview'}
        className="max-h-[90vh] max-w-3xl overflow-y-auto"
      >
        {previewing && (
          <div className="space-y-3 pt-2">
            <p className="text-sm text-ink/70">{previewing.summary}</p>
            {previewing.days.map((day) => (
              <DayCard key={day.day_number} day={day} />
            ))}
          </div>
        )}
      </Modal>
    </div>
  )
}
