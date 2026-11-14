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
        <div className="rounded-xl border border-sage/30 bg-mint/30 p-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-navy">
              {styleDisplayNames[option.style] || option.style}
            </span>
            <Badge variant="success">Ready for Approval</Badge>
          </div>
          <p className="mt-1 text-xs text-ink/60 font-mono">ID: {option.option_id}</p>
          <p className="mt-2 text-sm text-ink/70 line-clamp-2">{option.summary}</p>
          <div className="mt-3 flex items-center gap-4 text-xs font-medium text-navy">
            <span>📅 {option.days.length} Days</span>
            <span>📍 {totalActivities} Scheduled Activities</span>
          </div>
        </div>

        <p className="text-sm text-ink/70">
          Are you sure you want to approve this itinerary? Once approved, this option will be marked
          as the confirmed itinerary baseline for travellers.
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-navy/10">
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={onConfirm}
            loading={isLoading}
          >
            Confirm Approval
          </Button>
        </div>
      </div>
    </Modal>
  )
}
