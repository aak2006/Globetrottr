import { Modal, Button, Badge } from '../../../components/ui'
import type { ItineraryOptionDetails } from '../../../types/travellerOptions'

interface ChooseConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  option: ItineraryOptionDetails | null
  isRecommended: boolean
  isLoading?: boolean
}

export default function ChooseConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  option,
  isRecommended,
  isLoading = false,
}: ChooseConfirmModalProps) {
  if (!option) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Confirm Your Itinerary Choice"
      className="max-w-md"
    >
      <div className="space-y-4 pt-2">
        <div className="rounded-xl border border-navy/10 bg-cream p-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-navy text-base">
              {option.title}
            </span>
            {isRecommended ? (
              <Badge variant="success">★ Recommended</Badge>
            ) : (
              <Badge variant="navy">Approved Option</Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-ink/50 font-mono">ID: {option.option_id}</p>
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
          Would you like to lock in the <strong>{option.title}</strong> as your chosen travel plan for the group getaway?
        </p>

        <p className="text-[11px] text-ink/60 bg-white p-2.5 rounded-lg border border-navy/10">
          ℹ️ Your selection is stored in frontend local state for this trip session. Group leaders will review aggregate preferences before publishing the final schedule.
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
            Confirm Itinerary
          </Button>
        </div>
      </div>
    </Modal>
  )
}
