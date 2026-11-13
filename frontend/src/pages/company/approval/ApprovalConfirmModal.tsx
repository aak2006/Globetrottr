import { Modal, Button, Badge } from '../../../components/ui'
import type { GeneratedItineraryOption } from '../../../types/approval'

interface ApprovalConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  option: GeneratedItineraryOption | null
  isLoading?: boolean
}

export default function ApprovalConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  option,
  isLoading = false,
}: ApprovalConfirmModalProps) {
  if (!option) return null

  const styleDisplayNames: Record<string, string> = {
    relaxed: 'Relaxed Itinerary',
    balanced: 'Balanced Itinerary',
    adventure: 'Adventure Itinerary',
  }

  const totalActivities = option.days.reduce((acc, d) => acc + d.activities.length, 0)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Approve Travel Itinerary"
      className="max-w-md"
    >
      <div className="space-y-4 pt-2">
        <div className="rounded-xl border border-green-200 bg-green-50/70 p-4">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-brand-700">
              {styleDisplayNames[option.style] || option.style}
            </span>
            <Badge variant="success">Ready for Approval</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono">ID: {option.option_id}</p>
          <p className="mt-2 text-sm text-slate-600 line-clamp-2">{option.summary}</p>
          <div className="mt-3 flex items-center gap-4 text-xs font-medium text-slate-700">
            <span>📅 {option.days.length} Days</span>
            <span>📍 {totalActivities} Scheduled Activities</span>
          </div>
        </div>

        <p className="text-sm text-slate-600">
          Are you sure you want to approve this itinerary? Once approved, this option will be marked
          as the confirmed itinerary baseline for travellers.
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            onClick={onConfirm}
            loading={isLoading}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            Confirm Approval
          </Button>
        </div>
      </div>
    </Modal>
  )
}
