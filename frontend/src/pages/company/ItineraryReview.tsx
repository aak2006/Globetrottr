import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ActivityBadge, AlertBanner, ApprovalBadge, Badge, Button, Card, EmptyState, ItineraryBadge, Spinner, buttonStyles } from '../../components/ui'
import { fetchTrip, fetchTripOptions, generateOptions, saveOption } from '../../mocks'
import { cn } from '../../lib/cn'
import { endTime, getActivityKind, prettify } from '../../lib/trips'
import type { Activity, ItineraryOption, ItineraryStyle } from '../../types'

const ORDER: ItineraryStyle[] = ['relaxed', 'balanced', 'adventure']

function editActivity(o: ItineraryOption, id: string, fn: (a: Activity) => Activity | null): ItineraryOption {
  return {
    ...o,
    days: o.days.map((d) => ({
      ...d,
      activities: d.activities.flatMap((a) => (a.activity_id === id ? (fn(a) ?? []) : [a])),
    })),
  }
}

export default function ItineraryReview() {
  const { tripId = '' } = useParams()
  const qc = useQueryClient()
  const trip = useQuery({ queryKey: ['trip', tripId], queryFn: () => fetchTrip(tripId) })
  const opts = useQuery({ queryKey: ['options', tripId], queryFn: () => fetchTripOptions(tripId) })
  const [active, setActive] = useState<ItineraryStyle>('balanced')
  const [drafts, setDrafts] = useState<Record<string, ItineraryOption>>({}) // unsaved edits, local until the edit endpoint exists

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['options', tripId] })
    qc.invalidateQueries({ queryKey: ['trip-summaries'] })
  }
  const generate = useMutation({ mutationFn: () => generateOptions(tripId), onSuccess: refresh })
  const save = useMutation({
    mutationFn: saveOption,
    onSuccess: (saved) => {
      setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== saved.option_id)))
      refresh()
    },
  })

  if (trip.isPending || opts.isPending) return <div className="flex justify-center py-16"><Spinner label="Loading" /></div>
  if (!trip.data) return <AlertBanner variant="error" title="Trip not found"><Link to="/company/dashboard" className="underline">Back to dashboard</Link></AlertBanner>

  const options = [...(opts.data ?? [])].sort((a, b) => ORDER.indexOf(a.style) - ORDER.indexOf(b.style))

  if (options.length === 0) {
    return (
      <EmptyState
        title={generate.isPending ? 'The AI is drafting your options…' : 'No options yet'}
        description={`Generate Relaxed, Balanced and Adventure itineraries for ${trip.data.title}.`}
        action={generate.isPending ? <Spinner label="Generating options" /> : <Button onClick={() => generate.mutate()}>Generate options</Button>}
      />
    )
  }

  const option = options.find((o) => o.style === active) ?? options[0]
  const shown = drafts[option.option_id] ?? option
  const dirty = option.option_id in drafts
  const edit = (id: string, fn: (a: Activity) => Activity | null) =>
    setDrafts((d) => ({ ...d, [option.option_id]: editActivity(d[option.option_id] ?? option, id, fn) }))

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-sage">AI itinerary review</p>
          <h1 className="text-4xl">{trip.data.title}</h1>
        </div>
        <Link to={`/company/trips/${tripId}/approval`} className={buttonStyles('primary')}>Continue to approval</Link>
      </header>

      <div role="tablist" className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.option_id}
            type="button"
            role="tab"
            aria-selected={o.style === option.style}
            onClick={() => setActive(o.style)}
            className={cn('flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium capitalize transition-colors', o.style === option.style ? 'border-navy bg-navy text-cream' : 'border-navy/20 bg-white text-navy hover:border-navy/50')}
          >
            {o.style}
            {(o.option_id in drafts) && <span className="h-2 w-2 rounded-full bg-flame" title="Unsaved changes" />}
          </button>
        ))}
      </div>

      <Card className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <ItineraryBadge type={option.style} />
          <ApprovalBadge status={option.status} />
        </div>
        <p className="text-sm text-ink/80">{option.summary}</p>
        {shown.days.length < trip.data.days.length && (
          <p className="text-xs text-ink/60">This option covers {shown.days.length} of the trip's {trip.data.days.length} days.</p>
        )}
      </Card>

      {shown.days.map((day) => (
        <section key={day.day_number} className="space-y-3">
          <h2 className="text-2xl">Day {day.day_number}</h2>
          {day.activities.length === 0 && <p className="text-sm text-ink/60">Free day. No activities planned.</p>}
          {day.activities.map((a) => {
            const kind = getActivityKind(a)
            const locked = a.is_fixed
            return (
              <Card key={a.activity_id} padding="sm" className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="w-full shrink-0 sm:w-36">
                  {locked ? (
                    <p className="text-sm font-semibold text-navy">{a.start_time ?? 'Time TBC'}{a.end_time && ` – ${a.end_time}`}</p>
                  ) : (
                    <label className="flex items-center gap-2 text-sm">
                      <span className="sr-only">Start time for {a.name}</span>
                      <input
                        type="time"
                        value={a.start_time ?? ''}
                        onChange={(e) => edit(a.activity_id, (x) => ({ ...x, start_time: e.target.value || null, end_time: endTime(e.target.value || null, x.duration) }))}
                        className="rounded-md border border-navy/20 bg-white px-2 py-1"
                      />
                    </label>
                  )}
                  {!locked && a.end_time && <p className="mt-1 text-xs text-ink/60">ends {a.end_time}</p>}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base">{a.name}</h3>
                    <ActivityBadge type={kind} />
                    <Badge>{a.walking_level}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink/70">
                    {[prettify(a.category), `${a.duration} min`, a.location.name].join(' · ')}
                    {(a.location.latitude == null || a.location.longitude == null) && <span className="ml-2 text-flame-dark">Location not verified</span>}
                  </p>
                </div>
                {!locked && <Button variant="danger" size="sm" onClick={() => edit(a.activity_id, () => null)}>Remove</Button>}
              </Card>
            )
          })}
        </section>
      ))}

      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/10 bg-white/95 p-4 shadow-md backdrop-blur">
        <p className="text-sm text-ink/70">{dirty ? 'You have unsaved changes. Saving sends this option back to pending approval.' : 'Fixed activities are locked. You can retime or remove the rest.'}</p>
        <div className="flex gap-2">
          <Button variant="ghost" disabled={!dirty} onClick={() => setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== option.option_id)))}>Discard</Button>
          <Button disabled={!dirty} loading={save.isPending} onClick={() => save.mutate({ ...shown, status: 'pending_approval' })}>Save changes</Button>
        </div>
      </div>
    </div>
  )
}