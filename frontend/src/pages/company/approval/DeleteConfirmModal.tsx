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
        <p className="text-sm text-slate-600">
          Are you sure you want to remove this activity from <strong>Day {dayNumber}</strong>?
        </p>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
          <p className="font-semibold text-slate-800">{activity.name}</p>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
            <span>⏰ {activity.start_time} – {activity.end_time}</span>
            <span>•</span>
            <span className="capitalize">{activity.category}</span>
            <span>•</span>
            <span>{activity.is_fixed ? 'Fixed' : 'Flexible'}</span>
          </div>
        </div>

        <p className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
          ⚠️ This will remove the activity from this itinerary option. You can save or discard these changes.
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={onConfirm}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            Remove Activity
          </Button>
        </div>
      </div>
    </Modal>
  )
}
