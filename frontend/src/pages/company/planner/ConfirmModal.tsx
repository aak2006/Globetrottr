import type { ReactNode } from 'react'
import { Button, Modal } from '../../../components/ui'

interface ConfirmModalProps {
  isOpen: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  /** dangerSolid for reject/remove, primary for approve */
  tone?: 'primary' | 'dangerSolid'
  isLoading?: boolean
  onConfirm: () => void
  onClose: () => void
}

/** Small yes/no dialog used for approve, reject and remove in the planner. */
export default function ConfirmModal({
  isOpen,
  title,
  children,
  confirmLabel,
  tone = 'primary',
  isLoading = false,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} className="max-w-md">
      <div className="space-y-4 pt-2 text-sm text-ink/80">
        {children}
        <div className="flex justify-end gap-3 border-t border-navy/10 pt-3">
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={isLoading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
