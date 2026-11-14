import { AlertBanner, Badge, Button, Modal } from '../../../components/ui'
import type { BadgeVariant } from '../../../components/ui/Badge'
import type {
  GroupId,
  GroupTraveller,
  RegistrationStatus,
  TripGroup,
} from '../../../types/groupManagement'

interface TravellerDetailModalProps {
  traveller: GroupTraveller | null
  groups: TripGroup[]
  allTravellers: GroupTraveller[]
  isBusy: boolean
  errorMessage: string | null
  onClose: () => void
  onEdit: (traveller: GroupTraveller) => void
  onRemove: (traveller: GroupTraveller) => void
  onChangeGroup: (travellerId: string, groupId: GroupId | null) => void
  onChangeStatus: (travellerId: string, status: RegistrationStatus) => void
}

const STATUS_VARIANT: Record<RegistrationStatus, BadgeVariant> = {
  Confirmed: 'success',
  Pending: 'warning',
  Cancelled: 'danger',
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

export default function TravellerDetailModal({
  traveller,
  groups,
  allTravellers,
  isBusy,
  errorMessage,
  onClose,
  onEdit,
  onRemove,
  onChangeGroup,
  onChangeStatus,
}: TravellerDetailModalProps) {
  if (!traveller) return null

  return (
    <Modal isOpen={!!traveller} onClose={onClose} title="Traveller Details" className="max-w-xl">
      <div className="space-y-5">
        {errorMessage && <AlertBanner variant="error">{errorMessage}</AlertBanner>}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/10 bg-cream/50 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
              {initials(traveller.name)}
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-navy">{traveller.name}</h3>
              <p className="font-mono text-xs text-ink/65">
                {traveller.traveller_id} · Registered {traveller.registered_at}
              </p>
            </div>
          </div>
          <Badge variant={STATUS_VARIANT[traveller.status]}>{traveller.status}</Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-navy/10 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sage">Email</p>
            <p className="mt-1 font-medium text-navy">{traveller.email}</p>
          </div>
          <div className="rounded-lg border border-navy/10 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sage">Phone</p>
            <p className="mt-1 font-medium text-navy">{traveller.phone}</p>
          </div>
          <div className="rounded-lg border border-navy/10 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sage">Activity Level</p>
            <p className="mt-1 font-medium text-navy">{traveller.activity_level}</p>
          </div>
          <div className="rounded-lg border border-navy/10 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sage">Preferred Pace</p>
            <p className="mt-1 font-medium text-navy">{traveller.preferred_pace}</p>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-sage">Interests</p>
          <div className="flex flex-wrap gap-1.5">
            {traveller.interests.map((interest) => (
              <Badge key={interest} variant="outline">
                {interest}
              </Badge>
            ))}
          </div>
        </div>

        {(traveller.emergency_contact || traveller.dietary_notes || traveller.notes) && (
          <div className="space-y-2 rounded-xl border border-navy/10 bg-cream/30 p-3.5 text-sm">
            {traveller.emergency_contact && (
              <p>
                <span className="font-semibold text-navy">Emergency contact: </span>
                <span className="text-ink/80">{traveller.emergency_contact}</span>
              </p>
            )}
            {traveller.dietary_notes && (
              <p>
                <span className="font-semibold text-navy">Dietary notes: </span>
                <span className="text-ink/80">{traveller.dietary_notes}</span>
              </p>
            )}
            {traveller.notes && (
              <p>
                <span className="font-semibold text-navy">Notes: </span>
                <span className="text-ink/80">{traveller.notes}</span>
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 border-t border-navy/10 pt-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="detail-group-select" className="text-xs font-semibold uppercase tracking-wider text-sage">
              Assigned Group
            </label>
            <select
              id="detail-group-select"
              value={traveller.group_id ?? ''}
              disabled={isBusy}
              onChange={(e) => {
                const next = e.target.value as GroupId | ''
                onChangeGroup(traveller.traveller_id, next === '' ? null : next)
              }}
              className="rounded-lg border border-navy/20 bg-white px-3 py-2 text-sm text-navy focus:border-navy focus:outline-none disabled:opacity-50"
            >
              <option value="">Unassigned</option>
              {groups.map((group) => {
                const count = allTravellers.filter(
                  (t) => t.group_id === group.group_id && t.traveller_id !== traveller.traveller_id,
                ).length
                const isFull = count >= group.capacity
                return (
                  <option key={group.group_id} value={group.group_id} disabled={isFull}>
                    {group.name} ({count}/{group.capacity}){isFull ? ' — Full' : ''}
                  </option>
                )
              })}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="detail-status-select" className="text-xs font-semibold uppercase tracking-wider text-sage">
              Registration Status
            </label>
            <select
              id="detail-status-select"
              value={traveller.status}
              disabled={isBusy}
              onChange={(e) =>
                onChangeStatus(traveller.traveller_id, e.target.value as RegistrationStatus)
              }
              className="rounded-lg border border-navy/20 bg-white px-3 py-2 text-sm text-navy focus:border-navy focus:outline-none disabled:opacity-50"
            >
              <option value="Confirmed">Confirmed</option>
              <option value="Pending">Pending</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-4">
          <Button
            variant="danger"
            size="sm"
            disabled={isBusy}
            onClick={() => onRemove(traveller)}
          >
            Remove Traveller
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={isBusy} onClick={() => onEdit(traveller)}>
              Edit Details
            </Button>
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
