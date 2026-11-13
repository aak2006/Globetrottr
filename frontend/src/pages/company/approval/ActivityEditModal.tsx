import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal, Button, Input, Textarea, Select } from '../../../components/ui'
import type { ApprovalActivity } from '../../../types/approval'
import { getLocationName, createLocationValue } from '../../../types/approval'

interface ActivityEditModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (activity: ApprovalActivity, targetDayNumber: number) => void
  activity: ApprovalActivity | null // null means adding a new activity
  dayNumber: number
  availableDays: number[]
}

const CATEGORY_OPTIONS = [
  { label: 'Sightseeing', value: 'sightseeing' },
  { label: 'Nature & Wildlife', value: 'nature' },
  { label: 'Culture & Heritage', value: 'culture' },
  { label: 'Adventure & Trekking', value: 'adventure' },
  { label: 'Culinary & Dining', value: 'culinary' },
  { label: 'Relaxation & Leisure', value: 'relaxation' },
]

interface ActivityFormContentProps {
  activity: ApprovalActivity | null
  dayNumber: number
  availableDays: number[]
  onClose: () => void
  onSave: (activity: ApprovalActivity, targetDayNumber: number) => void
}

function ActivityFormContent({
  activity,
  dayNumber,
  availableDays,
  onClose,
  onSave,
}: ActivityFormContentProps) {
  const isEditing = Boolean(activity)

  const [name, setName] = useState(activity?.name || '')
  const [description, setDescription] = useState(activity?.description || '')
  const [location, setLocation] = useState(activity ? getLocationName(activity.location) : '')
  const [duration, setDuration] = useState<number | string>(activity?.duration || 60)
  const [category, setCategory] = useState(activity?.category || 'sightseeing')
  const [startTime, setStartTime] = useState(activity?.start_time || '10:00')
  const [endTime, setEndTime] = useState(activity?.end_time || '11:00')
  const [isFixed, setIsFixed] = useState(activity?.is_fixed || false)
  const [selectedDay, setSelectedDay] = useState<number>(dayNumber)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validate = (): boolean => {
    const errs: Record<string, string> = {}
    if (!name.trim()) {
      errs.name = 'Activity name is required.'
    }
    if (!location.trim()) {
      errs.location = 'Location is required.'
    }
    const numDuration = Number(duration)
    if (!numDuration || numDuration <= 0) {
      errs.duration = 'Duration must be greater than 0 minutes.'
    }
    if (!startTime.trim()) {
      errs.startTime = 'Start time is required.'
    }
    if (!endTime.trim()) {
      errs.endTime = 'End time is required.'
    }
    if (startTime && endTime && startTime >= endTime) {
      errs.endTime = 'End time should be after start time.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const updated: ApprovalActivity = {
      activity_id: activity ? activity.activity_id : '',
      name: name.trim(),
      description: description.trim(),
      location: createLocationValue(location),
      duration: Number(duration),
      category: category || 'sightseeing',
      is_fixed: isFixed,
      start_time: startTime,
      end_time: endTime,
    }

    onSave(updated, selectedDay)
    onClose()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      {/* Activity Name */}
      <Input
        label="Activity Name *"
        placeholder="e.g. KDHP Tea Museum & Factory Tour"
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          if (errors.name) setErrors((prev) => ({ ...prev, name: '' }))
        }}
        error={errors.name}
      />

      {/* Description */}
      <Textarea
        label="Description"
        placeholder="Provide context, highlights, or group instructions..."
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={3}
        helperText="Explain what travellers will experience during this activity."
      />

      {/* Location & Day Assignment */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Location *"
          placeholder="e.g. Mattupetty Dam Reservoir, Munnar"
          value={location}
          onChange={(e) => {
            setLocation(e.target.value)
            if (errors.location) setErrors((prev) => ({ ...prev, location: '' }))
          }}
          error={errors.location}
        />

        <Select
          label="Assign to Day"
          value={String(selectedDay)}
          onChange={(e) => setSelectedDay(Number(e.target.value))}
          options={availableDays.map((d) => ({
            label: `Day ${d}`,
            value: String(d),
          }))}
        />
      </div>

      {/* Timing and Duration */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          label="Start Time *"
          type="time"
          value={startTime}
          onChange={(e) => {
            setStartTime(e.target.value)
            if (errors.startTime) setErrors((prev) => ({ ...prev, startTime: '' }))
          }}
          error={errors.startTime}
        />

        <Input
          label="End Time *"
          type="time"
          value={endTime}
          onChange={(e) => {
            setEndTime(e.target.value)
            if (errors.endTime) setErrors((prev) => ({ ...prev, endTime: '' }))
          }}
          error={errors.endTime}
        />

        <Input
          label="Duration (minutes) *"
          type="number"
          min={15}
          step={15}
          value={duration}
          onChange={(e) => {
            setDuration(e.target.value)
            if (errors.duration) setErrors((prev) => ({ ...prev, duration: '' }))
          }}
          error={errors.duration}
        />
      </div>

      {/* Category & Fixed/Flexible Type */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={CATEGORY_OPTIONS}
        />

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-brand-700">Activity Type</span>
          <div className="flex items-center gap-3 pt-2">
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="radio"
                name="activityType"
                checked={!isFixed}
                onChange={() => setIsFixed(false)}
                className="h-4 w-4 text-brand-600 focus:ring-brand-500"
              />
              <span className="font-medium text-slate-700">Flexible Activity</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="radio"
                name="activityType"
                checked={isFixed}
                onChange={() => setIsFixed(true)}
                className="h-4 w-4 text-brand-600 focus:ring-brand-500"
              />
              <span className="font-semibold text-brand-600">Fixed Milestone</span>
            </label>
          </div>
          <span className="text-xs text-slate-500">
            Fixed activities are mandatory for the whole group (e.g. booked safaris, group dinners).
          </span>
        </div>
      </div>

      {/* Existing Activity ID indicator (preserved) */}
      {isEditing && activity && (
        <div className="rounded-md bg-slate-100 px-3 py-2 text-xs text-slate-600">
          <span className="font-medium">Master Activity ID:</span> {activity.activity_id} (Preserved in contract)
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
        <Button variant="ghost" onClick={onClose} type="button">
          Cancel
        </Button>
        <Button variant="primary" type="submit">
          {isEditing ? 'Save Changes' : 'Add Activity'}
        </Button>
      </div>
    </form>
  )
}

export default function ActivityEditModal({
  isOpen,
  onClose,
  onSave,
  activity,
  dayNumber,
  availableDays,
}: ActivityEditModalProps) {
  if (!isOpen) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={activity ? 'Edit Activity Details' : 'Add New Itinerary Activity'}
      className="max-w-2xl"
    >
      <ActivityFormContent
        key={activity?.activity_id ? `edit-${activity.activity_id}` : `add-day-${dayNumber}`}
        activity={activity}
        dayNumber={dayNumber}
        availableDays={availableDays}
        onClose={onClose}
        onSave={onSave}
      />
    </Modal>
  )
}
