import { Modal, Button } from '../../../components/ui'
import type { ApprovalActivity } from '../../../types/approval'

interface DeleteConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  activity: ApprovalActivity | null
  dayNumber: number
}

export default function DeleteConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  activity,
  dayNumber,
}: DeleteConfirmModalProps) {
  if (!activity) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Activity"
      className="max-w-md"
    >
      <div className="space-y-4 pt-2">
        <p className="text-sm text-ink/70">
          Are you sure you want to remove this activity from <strong>Day {dayNumber}</strong>?
        </p>

        <div className="rounded-lg border border-navy/10 bg-cream p-3 text-sm">
          <p className="font-bold text-navy">{activity.name}</p>
          <div className="mt-1 flex items-center gap-2 text-xs text-ink/60">
            <span>⏰ {activity.start_time} – {activity.end_time}</span>
            <span>•</span>
            <span className="capitalize">{activity.category}</span>
            <span>•</span>
            <span>{activity.is_fixed ? 'Fixed' : 'Flexible'}</span>
          </div>
        </div>

        <p className="text-xs text-navy bg-sun/30 p-2.5 rounded-lg border border-sun-dark/30">
          ⚠️ This will remove the activity from this itinerary option. You can save or discard these changes.
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-navy/10">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="dangerSolid"
            onClick={onConfirm}
          >
            Remove Activity
          </Button>
        </div>
      </div>
    </Modal>
  )
}
