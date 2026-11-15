import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { AlertBanner, Badge, Button, FileUpload, Input, Spinner } from '../../components/ui'
import { tripsService } from '../../services/tripsService'
import type { ParsedTripMetadata } from '../../services/tripsService'
import { SAMPLE_ACTIVITIES, validateMasterActivities } from '../../lib/masterItinerary'
import type { MasterActivity } from '../../types'

const STEPS = ['Trip details', 'Your itinerary', 'Review options']

/** Warm cream/sun section used instead of a white card on this page. */
function WarmSection({ step, icon, title, children }: { step: number; icon: string; title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-sun-dark/40 bg-sun/20 p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-2xl">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sun text-base font-bold text-navy ring-1 ring-sun-dark">
          {step}
        </span>
        <span>
          <span aria-hidden="true">{icon}</span> {title}
        </span>
      </h2>
      {children}
    </section>
  )
}

export default function CreateTrip() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [form, setForm] = useState({ title: '', destination: '', duration_days: '', start_date: '', group_size: '' })
  const [activities, setActivities] = useState<MasterActivity[]>([])
  const [fileErrors, setFileErrors] = useState<string[]>([])
  const [fileWarnings, setFileWarnings] = useState<string[]>([])
  const [parsedSummary, setParsedSummary] = useState<string>('')
  const [tripMetadata, setTripMetadata] = useState<ParsedTripMetadata | null>(null)
  const [uploadMeta, setUploadMeta] = useState<{
    filename: string
    fileType: string
    progress: number
    status: 'idle' | 'uploading' | 'processing' | 'ready' | 'needs_review' | 'error'
  }>({ filename: '', fileType: '', progress: 0, status: 'idle' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const create = useMutation({
    mutationFn: (input: Parameters<typeof tripsService.createTrip>[0]) => tripsService.createTrip(input),
    onSuccess: (trip) => {
      qc.invalidateQueries({ queryKey: ['trip-summaries'] })
      navigate(`/company/trips/${trip.trip_id}/planner`)
    },
  })

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onFiles(files: File[]) {
    if (files.length === 0) {
      setActivities([])
      setFileErrors([])
      setFileWarnings([])
      setParsedSummary('')
      setTripMetadata(null)
      setUploadMeta({ filename: '', fileType: '', progress: 0, status: 'idle' })
      return
    }

    const file = files[0]
    const ext = file.name.includes('.') ? file.name.split('.').pop()?.toUpperCase() ?? 'FILE' : 'FILE'
    setFileErrors([])
    setFileWarnings([])
    setParsedSummary('')
    setTripMetadata(null)
    setUploadMeta({ filename: file.name, fileType: ext, progress: 0, status: 'uploading' })

    try {
      const parsed = await tripsService.parseItineraryFile(
        file,
        (pct) => {
          setUploadMeta((prev) => ({
            ...prev,
            progress: pct,
            status: pct >= 100 ? 'processing' : 'uploading',
          }))
        },
        form.destination,
      )
      setActivities(parsed.activities)
      setFileErrors(parsed.validation_errors)
      setFileWarnings(parsed.warnings)
      setParsedSummary(parsed.summary)
      setTripMetadata(parsed.trip_metadata ?? null)
      if (parsed.trip_metadata) {
        const meta = parsed.trip_metadata
        setForm((prev) => ({
          ...prev,
          title: prev.title || meta.title || '',
          destination: prev.destination || meta.destination || '',
          duration_days:
            prev.duration_days ||
            (meta.duration_days ? String(meta.duration_days) : parsed.day_count ? String(parsed.day_count) : ''),
          start_date: prev.start_date || meta.start_date || '',
        }))
      } else if (parsed.day_count > 0) {
        setForm((prev) => ({
          ...prev,
          duration_days: prev.duration_days || String(parsed.day_count),
        }))
      }
      setUploadMeta({
        filename: parsed.filename,
        fileType: parsed.file_type.toUpperCase(),
        progress: 100,
        status: parsed.validation_errors.length > 0 ? 'needs_review' : 'ready',
      })
    } catch (err) {
      setActivities([])
      setFileErrors([
        err instanceof Error ? err.message : 'Unable to process the uploaded itinerary file.',
      ])
      setUploadMeta({
        filename: file.name,
        fileType: ext,
        progress: 100,
        status: 'error',
      })
    }
  }

  function updateActivity(index: number, patch: Partial<MasterActivity>) {
    setActivities((prev) => {
      const next = prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
      const validation = validateMasterActivities(next)
      setFileErrors(validation)
      setUploadMeta((meta) =>
        meta.status === 'idle'
          ? meta
          : { ...meta, status: validation.length > 0 ? 'needs_review' : 'ready' },
      )
      return next
    })
  }

  function removeActivity(index: number) {
    setActivities((prev) => {
      const next = prev.filter((_, idx) => idx !== index)
      const validation = next.length > 0 ? validateMasterActivities(next) : []
      setFileErrors(validation)
      return next
    })
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (create.isPending) return // loading ignores clicks but a form can still submit
    const days = Number(form.duration_days)
    const group = form.group_size ? Number(form.group_size) : undefined
    const next: Record<string, string> = {}
    if (!form.title.trim()) next.title = 'Give your trip a name'
    if (!form.destination.trim()) next.destination = 'Where is the trip going?'
    if (!Number.isInteger(days) || days < 1 || days > 14) next.duration_days = 'Enter 1 to 14 days'
    if (group !== undefined && (!Number.isInteger(group) || group < 1)) next.group_size = 'Enter a whole number'
    if (activities.length === 0) next.activities = 'Upload a valid itinerary file first'
    else if (fileErrors.length > 0) next.activities = 'Resolve all itinerary validation errors before creating the trip'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    create.mutate({
      title: form.title.trim(),
      destination: form.destination.trim(),
      duration_days: days,
      start_date: form.start_date || undefined,
      group_size: group,
      overview: tripMetadata?.overview || undefined,
      notes: tripMetadata?.notes?.length ? tripMetadata.notes : undefined,
      preferences: tripMetadata?.preferences?.length ? tripMetadata.preferences : undefined,
      accommodation: tripMetadata?.accommodation?.length ? tripMetadata.accommodation : undefined,
      transport: tripMetadata?.transport?.length ? tripMetadata.transport : undefined,
      activities,
    })
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl space-y-6" noValidate>
      <header>
        <p className="text-sm font-medium text-sage">New trip</p>
        <h1 className="text-4xl">Create a trip</h1>
        <p className="mt-1 text-sm text-ink/70">
          Tell us a little about the trip and share your plan. We'll shape it into three options for you.
        </p>
        <ol className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Steps">
          {STEPS.map((step, i) => (
            <li key={step} className="rounded-full border border-sun-dark/60 bg-sun/50 px-3 py-1 text-navy">
              <span className="font-bold">{i + 1}</span> {step}
            </li>
          ))}
        </ol>
      </header>

      <WarmSection step={1} icon="📝" title="Trip details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input name="title" label="Trip name" value={form.title} onChange={set('title')} error={errors.title} placeholder="Munnar Escape" />
          <Input name="destination" label="Destination" value={form.destination} onChange={set('destination')} error={errors.destination} placeholder="Munnar, Kerala" />
          <Input name="duration_days" label="Number of days" type="number" min={1} max={14} value={form.duration_days} onChange={set('duration_days')} error={errors.duration_days} />
          <Input name="group_size" label="Group size (optional)" type="number" min={1} value={form.group_size} onChange={set('group_size')} error={errors.group_size} />
          <Input name="start_date" label="Start date (optional)" type="date" value={form.start_date} onChange={set('start_date')} helperText="Leave empty if dates aren't fixed yet" />
        </div>
      </WarmSection>

      <WarmSection step={2} icon="🗂️" title="Your itinerary">
        <p className="text-sm text-ink/70">
          Upload your master itinerary as a <strong>PDF</strong>, <strong>JSON</strong>, <strong>CSV</strong>, or <strong>Word (.docx)</strong> file. Extracted activities are mapped to <code>activity_id</code>, <code>name</code>, <code>duration_minutes</code>, <code>location</code>, and <code>is_fixed</code> for your review before creating the trip.
        </p>
        <FileUpload accept=".pdf,.json,.csv,.doc,.docx" multiple={false} onFilesSelected={onFiles} />

        {uploadMeta.status !== 'idle' && (
          <div className="rounded-lg border border-navy/10 bg-white p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-navy">{uploadMeta.filename}</span>
                <Badge variant="outline">{uploadMeta.fileType}</Badge>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium">
                {(uploadMeta.status === 'uploading' || uploadMeta.status === 'processing') && (
                  <Spinner size="sm" />
                )}
                <Badge
                  variant={
                    uploadMeta.status === 'ready'
                      ? 'success'
                      : uploadMeta.status === 'error'
                        ? 'danger'
                        : uploadMeta.status === 'needs_review'
                          ? 'warning'
                          : 'info'
                  }
                >
                  {uploadMeta.status === 'uploading' && `Uploading (${uploadMeta.progress}%)`}
                  {uploadMeta.status === 'processing' && 'Extracting & validating…'}
                  {uploadMeta.status === 'ready' && 'Ready for review'}
                  {uploadMeta.status === 'needs_review' && 'Fix validation errors'}
                  {uploadMeta.status === 'error' && 'Upload failed'}
                </Badge>
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-cream">
              <div
                className="h-full bg-sage transition-all duration-200"
                style={{ width: `${uploadMeta.progress}%` }}
              />
            </div>
          </div>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setActivities(SAMPLE_ACTIVITIES)
            setFileErrors([])
            setFileWarnings([])
            setParsedSummary(`${SAMPLE_ACTIVITIES.length} activities loaded`)
            setUploadMeta({ filename: 'sample_munnar.json', fileType: 'JSON', progress: 100, status: 'ready' })
          }}
        >
          Or try the sample Munnar itinerary
        </Button>

        {fileErrors.length > 0 && (
          <AlertBanner variant="error" title="Unresolved fields to fix before creating the trip">
            <ul className="list-disc pl-5">{fileErrors.slice(0, 8).map((m) => <li key={m}>{m}</li>)}</ul>
            {fileErrors.length > 8 && <p className="mt-1">…and {fileErrors.length - 8} more</p>}
          </AlertBanner>
        )}

        {fileWarnings.length > 0 && (
          <AlertBanner variant="warning" title="Extraction notice">
            <ul className="list-disc pl-5">{fileWarnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </AlertBanner>
        )}

        {errors.activities && fileErrors.length === 0 && <p className="text-sm text-flame-dark" role="alert">{errors.activities}</p>}

        {activities.length > 0 && (
          <p className="rounded-lg border border-sage/40 bg-mint px-4 py-3 text-sm font-medium text-sage-dark" role="status">
            {fileErrors.length === 0
              ? `✓ ${parsedSummary || `${activities.length} activities extracted`}. Review or edit any field below before creating the trip.`
              : `⚠ ${parsedSummary || `${activities.length} activities extracted`}. Please resolve the highlighted errors above before creating the trip.`}
          </p>
        )}

        {tripMetadata &&
          (tripMetadata.overview ||
            (tripMetadata.notes && tripMetadata.notes.length > 0) ||
            (tripMetadata.preferences && tripMetadata.preferences.length > 0) ||
            (tripMetadata.accommodation && tripMetadata.accommodation.length > 0) ||
            (tripMetadata.transport && tripMetadata.transport.length > 0)) && (
            <div className="space-y-2 rounded-lg border border-sun-dark/40 bg-white/80 p-4 text-xs text-ink/80">
              <p className="font-bold uppercase tracking-wide text-navy">Extracted Document Details</p>
              {tripMetadata.overview && (
                <p><span className="font-semibold text-navy">Overview:</span> {tripMetadata.overview}</p>
              )}
              {tripMetadata.accommodation && tripMetadata.accommodation.length > 0 && (
                <p><span className="font-semibold text-navy">Accommodation:</span> {tripMetadata.accommodation.join(' • ')}</p>
              )}
              {tripMetadata.transport && tripMetadata.transport.length > 0 && (
                <p><span className="font-semibold text-navy">Transport:</span> {tripMetadata.transport.join(' • ')}</p>
              )}
              {tripMetadata.preferences && tripMetadata.preferences.length > 0 && (
                <p><span className="font-semibold text-navy">Preferences:</span> {tripMetadata.preferences.join(' • ')}</p>
              )}
              {tripMetadata.notes && tripMetadata.notes.length > 0 && (
                <div>
                  <span className="font-semibold text-navy">Notes & Instructions:</span>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5">
                    {tripMetadata.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

        {activities.length > 0 && (
          <div className="space-y-4">
            {Array.from(
              activities.reduce((groups, act, idx) => {
                const key = act.day_number ?? 0
                const list = groups.get(key) ?? []
                list.push({ act, idx })
                groups.set(key, list)
                return groups
              }, new Map<number, { act: MasterActivity; idx: number }[]>()),
            )
              .sort(([a], [b]) => (a === 0 ? 999 : a) - (b === 0 ? 999 : b))
              .map(([dayNum, items]) => (
                <div key={dayNum} className="overflow-hidden rounded-lg border border-sun-dark/40 bg-cream">
                  <div className="flex items-center justify-between bg-sun px-3 py-2 text-xs font-bold uppercase tracking-wide text-navy">
                    <span>{dayNum > 0 ? `Day ${dayNum}` : 'Unassigned Day'}</span>
                    <span>{items.length} {items.length === 1 ? 'activity' : 'activities'}</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-sun-dark/30 bg-sun/30 text-xs uppercase tracking-wide text-navy/80">
                        <tr>
                          <th className="p-2">Time</th>
                          <th className="p-2">Activity</th>
                          <th className="p-2">Location</th>
                          <th className="p-2">Mins</th>
                          <th className="p-2">Fixed</th>
                          <th className="p-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {items.map(({ act: a, idx }) => {
                          const locName = a.location?.name ?? ''
                          return (
                            <tr key={`${a.activity_id}-${idx}`} className="border-t border-sun-dark/25 bg-white/80">
                              <td className="p-1.5 text-xs text-ink/70 whitespace-nowrap">
                                {a.start_time ? `${a.start_time}${a.end_time ? `–${a.end_time}` : ' onward'}` : 'Not specified'}
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  aria-label={`Name for ${a.activity_id}`}
                                  value={a.name}
                                  onChange={(e) => updateActivity(idx, { name: e.target.value })}
                                  className="w-40 sm:w-52 rounded border border-navy/20 bg-white px-2 py-1 text-xs"
                                />
                                {a.description && (
                                  <p className="mt-0.5 max-w-xs text-[11px] text-ink/60" title={a.description}>
                                    {a.description}
                                  </p>
                                )}
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  aria-label={`Location for ${a.activity_id}`}
                                  value={locName}
                                  placeholder="Not specified"
                                  onChange={(e) =>
                                    updateActivity(idx, {
                                      location: { ...(a.location ?? {}), name: e.target.value },
                                    })
                                  }
                                  className="w-36 sm:w-44 rounded border border-navy/20 bg-white px-2 py-1 text-xs"
                                />
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="number"
                                  min={1}
                                  aria-label={`Duration for ${a.activity_id}`}
                                  value={a.duration_minutes ?? ''}
                                  placeholder="Not specified"
                                  onChange={(e) =>
                                    updateActivity(idx, {
                                      duration_minutes: e.target.value ? Number(e.target.value) : null,
                                    })
                                  }
                                  className="w-24 rounded border border-navy/20 bg-white px-1.5 py-1 text-xs"
                                />
                              </td>
                              <td className="p-1.5 text-center">
                                <input
                                  type="checkbox"
                                  aria-label={`Fixed activity ${a.activity_id}`}
                                  checked={Boolean(a.is_fixed)}
                                  onChange={(e) => updateActivity(idx, { is_fixed: e.target.checked })}
                                />
                              </td>
                              <td className="p-1.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeActivity(idx)}
                                  aria-label={`Remove ${a.name || a.activity_id}`}
                                  className="rounded px-2 py-0.5 text-xs text-flame hover:bg-flame/10"
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
          </div>
        )}
      </WarmSection>

      {create.isError && <AlertBanner variant="error" title="Couldn't create the trip">Something went wrong on our side. Please try again.</AlertBanner>}
      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
        <p className="text-center text-sm text-ink/60 sm:text-right">Next, you'll review three options for this trip.</p>
        <Button type="submit" size="lg" loading={create.isPending}>Create trip →</Button>
      </div>
    </form>
  )
}