import { Button, Modal } from '../../../components/ui'
import type { GroupTraveller } from '../../../types/groupManagement'

interface RemoveTravellerModalProps {
  traveller: GroupTraveller | null
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => void
}

export default function RemoveTravellerModal({
  traveller,
  isDeleting,
  onClose,
  onConfirm,
}: RemoveTravellerModalProps) {
  return (
    <Modal isOpen={!!traveller} onClose={onClose} title="Remove Traveller" className="max-w-md">
      <div className="space-y-4">
        <p className="text-sm text-ink/80">
          Are you sure you want to remove{' '}
          <span className="font-semibold text-navy">{traveller?.name}</span> ({traveller?.traveller_id}) from
          this trip&apos;s group roster? This will free up any group slot they currently occupy.
        </p>

        <div className="flex items-center justify-end gap-2 border-t border-navy/10 pt-4">
          <Button variant="outline" onClick={onClose} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="dangerSolid" onClick={onConfirm} disabled={isDeleting}>
            {isDeleting ? 'Removing...' : 'Remove Traveller'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
