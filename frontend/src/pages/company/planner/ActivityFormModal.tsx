import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button, Input, Modal, Select, Textarea } from '../../../components/ui'
import { endTime } from '../../../lib/trips'
import type { Activity, ActivityKind, WalkingLevel } from '../../../types'

interface ActivityFormModalProps {
  isOpen: boolean
  onClose: () => void
  /** Called with the edited/new activity and the day it should go on */
  onSave: (activity: Activity, dayNumber: number) => void
  activity: Activity | null // null = adding
  dayNumber: number
  availableDays: number[]
}

const KIND_OPTIONS = [
  { value: 'flexible', label: 'Flexible' },
  { value: 'fixed', label: 'Fixed (whole group)' },
  { value: 'optional', label: 'Optional' },
]
const WALKING_OPTIONS = [
  { value: 'easy', label: 'Easy' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'strenuous', label: 'Strenuous' },
]
const CATEGORY_OPTIONS = ['sightseeing', 'nature', 'culture', 'adventure', 'relaxation', 'local_exploration'].map((c) => ({
  value: c,
  label: c.replace('_', ' ').replace(/^./, (x) => x.toUpperCase()),
}))

function kindOf(a: Activity | null): ActivityKind {
  if (a?.is_fixed) return 'fixed'
  if (a?.is_optional) return 'optional'
  return 'flexible'
}

function Form({ activity, dayNumber, availableDays, onClose, onSave }: Omit<ActivityFormModalProps, 'isOpen'>) {
  const [name, setName] = useState(activity?.name ?? '')
  const [description, setDescription] = useState(activity?.description ?? '')
  const [location, setLocation] = useState(activity?.location?.name ?? '')
  const [duration, setDuration] = useState(String(activity?.duration ?? 60))
  const [category, setCategory] = useState(activity?.category ?? 'sightseeing')
  const [start, setStart] = useState(activity?.start_time ?? '')
  const [kind, setKind] = useState<ActivityKind>(kindOf(activity))
  const [walking, setWalking] = useState<WalkingLevel>(activity?.walking_level ?? 'easy')
  const [day, setDay] = useState(String(dayNumber))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const mins = Number(duration)
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Give the activity a name'
    if (!location.trim()) errs.location = 'Where does it happen?'
    if (!Number.isFinite(mins) || mins <= 0) errs.duration = 'Enter minutes above 0'
    setErrors(errs)
    if (Object.keys(errs).length) return

    // Keep verified coordinates only if the place didn't change
    const sameplace = activity && activity.location?.name === location.trim()
    onSave(
      {
        activity_id: activity?.activity_id ?? '',
        name: name.trim(),
        description: description.trim(),
        location: {
          name: location.trim(),
          latitude: sameplace ? activity.location?.latitude ?? null : null,
          longitude: sameplace ? activity.location?.longitude ?? null : null,
        },
        duration: mins,
        category,
        is_fixed: kind === 'fixed',
        is_optional: kind === 'optional',
        walking_level: walking,
        start_time: start || null,
        end_time: endTime(start || null, mins),
      },
      Number(day),
    )
    onClose()
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 pt-2">
      <Input label="Activity name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
      <Input
        label="Location"
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        error={errors.location}
        helperText="A new place shows as not verified until it has coordinates."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Start time" type="time" value={start} onChange={(e) => setStart(e.target.value)} helperText="Leave empty if TBC" />
        <Input
          label="Minutes"
          type="number"
          min={1}
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          error={errors.duration}
        />
        <Select
          label="Day"
          value={day}
          onChange={(e) => setDay(e.target.value)}
          options={availableDays.map((d) => ({ value: String(d), label: `Day ${d}` }))}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Select label="Type" value={kind} onChange={(e) => setKind(e.target.value as ActivityKind)} options={KIND_OPTIONS} />
        <Select label="Walking" value={walking} onChange={(e) => setWalking(e.target.value as WalkingLevel)} options={WALKING_OPTIONS} />
        <Select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={
            // Keep categories the AI sends that aren't in our short list
            CATEGORY_OPTIONS.some((o) => o.value === category)
              ? CATEGORY_OPTIONS
              : [...CATEGORY_OPTIONS, { value: category, label: category.replace(/_/g, ' ') }]
          }
        />
      </div>
      <Textarea label="Description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="flex justify-end gap-3 border-t border-navy/10 pt-3">
        <Button variant="ghost" type="button" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">{activity ? 'Save activity' : 'Add activity'}</Button>
      </div>
    </form>
  )
}

export default function ActivityFormModal({ isOpen, ...rest }: ActivityFormModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={rest.onClose} title={rest.activity ? 'Edit activity' : 'Add activity'} className="max-w-xl">
      {/* Remount per activity so the form starts from the right values */}
      {isOpen && <Form key={rest.activity?.activity_id ?? `new-${rest.dayNumber}`} {...rest} />}
    </Modal>
  )
}
