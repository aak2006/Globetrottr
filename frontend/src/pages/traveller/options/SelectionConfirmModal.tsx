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
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-brand-900 text-base">
              {option.title}
            </span>
            <Badge variant="info">3 Days</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono">Option ID: {option.option_id}</p>
          <p className="mt-2 text-xs text-slate-600 line-clamp-3 leading-relaxed">
            {option.summary}
          </p>

          <div className="mt-3 flex items-center gap-3 text-xs font-semibold text-slate-700">
            <span>👟 {option.walking_intensity} Walking</span>
            <span>•</span>
            <span>⏳ {option.travel_pace_label}</span>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Would you like to choose the <strong>{option.title}</strong> as your preferred travel plan for the Munnar trip?
        </p>

        <p className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
          ℹ️ Your selection is recorded locally for this session. Group coordinators will review all member preferences to finalize the master itinerary.
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            onClick={onConfirm}
            loading={isLoading}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            Confirm Selection
          </Button>
        </div>
      </div>
    </Modal>
  )
}
