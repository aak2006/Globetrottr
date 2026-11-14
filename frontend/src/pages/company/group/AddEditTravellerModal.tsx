import { useState } from 'react'
import { AlertBanner, Button, Input, Modal, Select } from '../../../components/ui'
import { AVAILABLE_INTERESTS } from '../../../mocks/groupManagementMockData'
import type {
  ActivityLevel,
  AddTravellerInput,
  GroupId,
  GroupTraveller,
  PreferredPace,
  RegistrationStatus,
  TripGroup,
} from '../../../types/groupManagement'

interface AddEditTravellerModalProps {
  isOpen: boolean
  mode: 'add' | 'edit'
  traveller?: GroupTraveller | null
  groups: TripGroup[]
  allTravellers: GroupTraveller[]
  isSubmitting: boolean
  submitError: string | null
  onClose: () => void
  onSubmit: (values: AddTravellerInput) => Promise<void>
}

interface TravellerFormProps {
  mode: 'add' | 'edit'
  traveller?: GroupTraveller | null
  groups: TripGroup[]
  allTravellers: GroupTraveller[]
  isSubmitting: boolean
  submitError: string | null
  onClose: () => void
  onSubmit: (values: AddTravellerInput) => Promise<void>
}

function TravellerForm({
  mode,
  traveller,
  groups,
  allTravellers,
  isSubmitting,
  submitError,
  onClose,
  onSubmit,
}: TravellerFormProps) {
  const [name, setName] = useState(traveller?.name ?? '')
  const [email, setEmail] = useState(traveller?.email ?? '')
  const [phone, setPhone] = useState(traveller?.phone ?? '')
  const [interests, setInterests] = useState<string[]>(traveller?.interests ?? ['Nature'])
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(traveller?.activity_level ?? 'Medium')
  const [preferredPace, setPreferredPace] = useState<PreferredPace>(traveller?.preferred_pace ?? 'Balanced')
  const [groupId, setGroupId] = useState<GroupId | ''>(traveller?.group_id ?? '')
  const [status, setStatus] = useState<RegistrationStatus>(traveller?.status ?? 'Pending')
  const [emergencyContact, setEmergencyContact] = useState(traveller?.emergency_contact ?? '')
  const [notes, setNotes] = useState(traveller?.notes ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const toggleInterest = (interest: string) => {
    setInterests((prev) =>
      prev.includes(interest) ? prev.filter((item) => item !== interest) : [...prev, interest],
    )
    setErrors((prev) => ({ ...prev, interests: '' }))
  }

  const validate = () => {
    const nextErrors: Record<string, string> = {}
    if (!name.trim()) nextErrors.name = 'Full name is required.'
    if (!email.trim()) {
      nextErrors.email = 'Email address is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (!phone.trim()) nextErrors.phone = 'Phone number is required.'
    if (interests.length === 0) nextErrors.interests = 'Select at least one interest.'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validate()) return

    await onSubmit({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      interests,
      activity_level: activityLevel,
      preferred_pace: preferredPace,
      group_id: groupId === '' ? null : groupId,
      status,
      emergency_contact: emergencyContact.trim() || undefined,
      notes: notes.trim() || undefined,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {submitError && <AlertBanner variant="error">{submitError}</AlertBanner>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Full name *"
          name="name"
          placeholder="e.g. Ananya Iyer"
          value={name}
          error={errors.name}
          onChange={(e) => {
            setName(e.target.value)
            setErrors((prev) => ({ ...prev, name: '' }))
          }}
        />
        <Input
          label="Email address *"
          name="email"
          type="email"
          placeholder="e.g. ananya@example.com"
          value={email}
          error={errors.email}
          onChange={(e) => {
            setEmail(e.target.value)
            setErrors((prev) => ({ ...prev, email: '' }))
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Phone number *"
          name="phone"
          placeholder="e.g. +91 98450 11223"
          value={phone}
          error={errors.phone}
          onChange={(e) => {
            setPhone(e.target.value)
            setErrors((prev) => ({ ...prev, phone: '' }))
          }}
        />
        <Input
          label="Emergency contact"
          name="emergency_contact"
          placeholder="Name & phone (optional)"
          value={emergencyContact}
          onChange={(e) => setEmergencyContact(e.target.value)}
        />
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium text-brand-700">Traveller interests *</p>
        <div className="flex flex-wrap gap-2">
          {AVAILABLE_INTERESTS.map((interest) => {
            const selected = interests.includes(interest)
            return (
              <button
                key={interest}
                type="button"
                onClick={() => toggleInterest(interest)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  selected
                    ? 'border-navy bg-navy text-white'
                    : 'border-navy/20 bg-cream/60 text-navy hover:bg-navy/5'
                }`}
              >
                {interest}
              </button>
            )
          })}
        </div>
        {errors.interests && (
          <p className="mt-1 text-sm text-red-600" role="alert">
            {errors.interests}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Select
          label="Activity level"
          name="activity_level"
          value={activityLevel}
          onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
          options={[
            { label: 'Low', value: 'Low' },
            { label: 'Medium', value: 'Medium' },
            { label: 'High', value: 'High' },
          ]}
        />
        <Select
          label="Preferred pace"
          name="preferred_pace"
          value={preferredPace}
          onChange={(e) => setPreferredPace(e.target.value as PreferredPace)}
          options={[
            { label: 'Relaxed', value: 'Relaxed' },
            { label: 'Balanced', value: 'Balanced' },
            { label: 'Adventure', value: 'Adventure' },
          ]}
        />
        <Select
          label="Registration status"
          name="status"
          value={status}
          onChange={(e) => setStatus(e.target.value as RegistrationStatus)}
          options={[
            { label: 'Confirmed', value: 'Confirmed' },
            { label: 'Pending', value: 'Pending' },
            { label: 'Cancelled', value: 'Cancelled' },
          ]}
        />
      </div>

      <div className="flex w-full flex-col gap-1.5">
        <label htmlFor="group-assignment-select" className="text-sm font-medium text-brand-700">
          Group assignment (optional)
        </label>
        <select
          id="group-assignment-select"
          value={groupId}
          onChange={(e) => setGroupId(e.target.value as GroupId | '')}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="">Unassigned</option>
          {groups.map((group) => {
            const count = allTravellers.filter(
              (t) => t.group_id === group.group_id && t.traveller_id !== traveller?.traveller_id,
            ).length
            const isFull = count >= group.capacity
            return (
              <option key={group.group_id} value={group.group_id} disabled={isFull}>
                {group.name} ({count}/{group.capacity} assigned){isFull ? ' — Full' : ''}
              </option>
            )
          })}
        </select>
      </div>

      <Input
        label="Coordinator notes"
        name="notes"
        placeholder="Dietary preferences, mobility notes, or special requests..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      <div className="flex items-center justify-end gap-2 border-t border-navy/10 pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? mode === 'add'
              ? 'Adding...'
              : 'Saving...'
            : mode === 'add'
              ? 'Add Traveller'
              : 'Save Changes'}
        </Button>
      </div>
    </form>
  )
}

export default function AddEditTravellerModal({
  isOpen,
  mode,
  traveller,
  groups,
  allTravellers,
  isSubmitting,
  submitError,
  onClose,
  onSubmit,
}: AddEditTravellerModalProps) {
  const formKey = `${mode}-${traveller?.traveller_id ?? 'new'}-${isOpen ? 'open' : 'closed'}`

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'add' ? 'Add Traveller' : `Edit ${traveller?.name ?? 'Traveller'}`}
      className="max-w-2xl"
    >
      <TravellerForm
        key={formKey}
        mode={mode}
        traveller={traveller}
        groups={groups}
        allTravellers={allTravellers}
        isSubmitting={isSubmitting}
        submitError={submitError}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    </Modal>
  )
}
