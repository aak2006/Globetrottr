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
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-red-900 capitalize">
              {option.style} Itinerary
            </span>
            <Badge variant="danger">Mark as Rejected</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono">ID: {option.option_id}</p>
          <p className="mt-2 text-sm text-slate-600 line-clamp-2">{option.summary}</p>
        </div>

        <p className="text-sm text-slate-600">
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

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <Button variant="ghost" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleConfirm}
            loading={isLoading}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            Confirm Rejection
          </Button>
        </div>
      </div>
    </Modal>
  )
}
