import { Modal, Button, Badge } from '../../../components/ui'
import type { ItineraryOptionDetails } from '../../../types/travellerOptions'

interface SelectionConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  option: ItineraryOptionDetails | null
  isLoading?: boolean
}

export default function SelectionConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  option,
  isLoading = false,
}: SelectionConfirmModalProps) {
  if (!option) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Confirm Your Itinerary Preference"
      className="max-w-md"
    >
      <div className="space-y-4 pt-2">
        <div className="rounded-xl border border-navy/10 bg-cream p-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-navy text-base">
              {option.title}
            </span>
            <Badge variant="navy">3 Days</Badge>
          </div>
          <p className="mt-1 text-xs text-ink/50 font-mono">Option ID: {option.option_id}</p>
          <p className="mt-2 text-xs text-ink/70 line-clamp-3 leading-relaxed">
            {option.summary}
          </p>

          <div className="mt-3 flex items-center gap-3 text-xs font-semibold text-navy">
            <span>👟 {option.walking_intensity} Walking</span>
            <span>•</span>
            <span>⏳ {option.travel_pace_label}</span>
          </div>
        </div>

        <p className="text-sm text-ink/70 leading-relaxed">
          Would you like to choose the <strong>{option.title}</strong> as your preferred travel plan for the Munnar trip?
        </p>

        <p className="text-[11px] text-ink/60 bg-white p-2.5 rounded-lg border border-navy/10">
          ℹ️ Your selection is recorded locally for this session. Group coordinators will review all member preferences to finalize the master itinerary.
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-navy/10">
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={onConfirm}
            loading={isLoading}
            className="font-bold shadow-xs"
          >
            Confirm Selection
          </Button>
        </div>
      </div>
    </Modal>
  )
}
