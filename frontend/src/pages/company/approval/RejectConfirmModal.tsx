import { useState } from 'react'
import { Modal, Button, Textarea, Badge } from '../../../components/ui'
import type { GeneratedItineraryOption } from '../../../types/approval'

interface RejectConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (reason: string) => void
  option: GeneratedItineraryOption | null
  isLoading?: boolean
}

export default function RejectConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  option,
  isLoading = false,
}: RejectConfirmModalProps) {
  const [reason, setReason] = useState('')

  if (!option) return null

  const handleConfirm = () => {
    onConfirm(reason)
    setReason('')
  }

  const handleClose = () => {
    setReason('')
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Reject Itinerary Option"
      className="max-w-md"
    >
      <div className="space-y-4 pt-2">
        <div className="rounded-xl border border-flame/30 bg-flame/5 p-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-flame-dark capitalize">
              {option.style} Itinerary
            </span>
            <Badge variant="danger">Mark as Rejected</Badge>
          </div>
          <p className="mt-1 text-xs text-ink/60 font-mono">ID: {option.option_id}</p>
          <p className="mt-2 text-sm text-ink/70 line-clamp-2">{option.summary}</p>
        </div>

        <p className="text-sm text-ink/70">
          Please confirm you wish to reject this itinerary option. You may provide an optional reason
          or feedback notes below:
        </p>

        <Textarea
          label="Rejection Reason (Optional)"
          placeholder="e.g. Daily travel time too strenuous for current group profile, or insufficient rest intervals..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          helperText="Reason is recorded locally for internal company review."
        />

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-navy/10">
          <Button variant="ghost" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="dangerSolid"
            onClick={handleConfirm}
            loading={isLoading}
          >
            Confirm Rejection
          </Button>
        </div>
      </div>
    </Modal>
  )
}
