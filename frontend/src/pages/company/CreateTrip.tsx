import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertBanner, Button, Card, FileUpload, Input } from '../../components/ui'
import { createTrip } from '../../mocks'
import { SAMPLE_ACTIVITIES, parseMasterItinerary } from '../../lib/masterItinerary'
import { prettify } from '../../lib/trips'
import type { MasterActivity } from '../../types'

export default function CreateTrip() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [form, setForm] = useState({ title: '', destination: '', duration_days: '', start_date: '', group_size: '' })
  const [activities, setActivities] = useState<MasterActivity[]>([])
  const [fileErrors, setFileErrors] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  const create = useMutation({
    mutationFn: createTrip,
    onSuccess: (trip) => {
      qc.invalidateQueries({ queryKey: ['trip-summaries'] })
      navigate(`/company/trips/${trip.trip_id}/review`)
    },
  })

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onFiles(files: File[]) {
    if (files.length === 0) {
      setActivities([])
      setFileErrors([])
      return
    }
    const { activities: parsed, errors: errs } = parseMasterItinerary(await files[0].text())
    setActivities(parsed)
    setFileErrors(errs)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (create.isPending) return // loading ignores clicks but a form can still submit
    const days = Number(form.duration_days)
    const group = form.group_size ? Number(form.group_size) : undefined
    const next: Record<string, string> = {}
    if (!form.title.trim()) next.title = 'Give the trip a name'
    if (!form.destination.trim()) next.destination = 'Where is the trip going?'
    if (!Number.isInteger(days) || days < 1 || days > 14) next.duration_days = 'Enter 1 to 14 days'
    if (group !== undefined && (!Number.isInteger(group) || group < 1)) next.group_size = 'Enter a whole number'
    if (activities.length === 0) next.activities = 'Upload a valid itinerary file first'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    create.mutate({
      title: form.title.trim(),
      destination: form.destination.trim(),
      duration_days: days,
      start_date: form.start_date || undefined,
      group_size: group,
      activities,
    })
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl space-y-6" noValidate>
      <header>
        <h1 className="text-4xl">Create a trip</h1>
        <p className="mt-1 text-sm text-ink/70">Add the trip details and upload your master itinerary. The AI drafts three options next.</p>
      </header>

      <Card title="Trip details" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input name="title" label="Trip name" value={form.title} onChange={set('title')} error={errors.title} placeholder="Munnar Escape" />
          <Input name="destination" label="Destination" value={form.destination} onChange={set('destination')} error={errors.destination} placeholder="Munnar, Kerala" />
          <Input name="duration_days" label="Number of days" type="number" min={1} max={14} value={form.duration_days} onChange={set('duration_days')} error={errors.duration_days} />
          <Input name="group_size" label="Group size (optional)" type="number" min={1} value={form.group_size} onChange={set('group_size')} error={errors.group_size} />
          <Input name="start_date" label="Start date (optional)" type="date" value={form.start_date} onChange={set('start_date')} helperText="Leave empty if dates aren't fixed yet" />
        </div>
      </Card>

      <Card title="Master itinerary" className="space-y-4">
        <p className="text-sm text-ink/70">
          A JSON file with your activities. Each needs <code>activity_id</code>, <code>name</code>, <code>duration_minutes</code> and <code>location</code>. Mark must-do activities with <code>"is_fixed": true</code>.
        </p>
        <FileUpload accept=".json" multiple={false} onFilesSelected={onFiles} />
        <Button variant="ghost" size="sm" onClick={() => { setActivities(SAMPLE_ACTIVITIES); setFileErrors([]) }}>
          Or use the sample Munnar itinerary
        </Button>

        {fileErrors.length > 0 && (
          <AlertBanner variant="error" title="Fix these in your file">
            <ul className="list-disc pl-5">{fileErrors.slice(0, 6).map((m) => <li key={m}>{m}</li>)}</ul>
            {fileErrors.length > 6 && <p className="mt-1">…and {fileErrors.length - 6} more</p>}
          </AlertBanner>
        )}
        {errors.activities && fileErrors.length === 0 && <p className="text-sm text-red-600" role="alert">{errors.activities}</p>}

        {activities.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-navy/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-mint/60 text-xs uppercase tracking-wide text-sage-dark">
                <tr><th className="p-2">ID</th><th className="p-2">Activity</th><th className="p-2">Category</th><th className="p-2">Mins</th><th className="p-2">Intensity</th><th className="p-2">Fixed</th></tr>
              </thead>
              <tbody>
                {activities.map((a) => (
                  <tr key={a.activity_id} className="border-t border-navy/10">
                    <td className="p-2 font-mono text-xs">{a.activity_id}</td>
                    <td className="p-2">{a.name}{a.location.latitude == null && <span className="ml-2 text-xs text-ink/50">(no coordinates)</span>}</td>
                    <td className="p-2">{prettify(a.category ?? 'sightseeing')}</td>
                    <td className="p-2">{a.duration_minutes}</td>
                    <td className="p-2">{a.intensity ?? 'low'}</td>
                    <td className="p-2">{a.is_fixed ? 'Yes' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {create.isError && <AlertBanner variant="error" title="Couldn't create the trip">Please try again.</AlertBanner>}
      <div className="flex justify-end">
        <Button type="submit" size="lg" loading={create.isPending}>Create trip</Button>
      </div>
    </form>
  )
}