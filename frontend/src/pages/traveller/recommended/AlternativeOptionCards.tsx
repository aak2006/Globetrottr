import { Button } from '../../../components/ui'
import type { ItineraryOptionDetails } from '../../../types/travellerOptions'

interface AlternativeOptionCardsProps {
  alternatives: ItineraryOptionDetails[]
  selectedOptionId: string | null
  onChooseOption: (option: ItineraryOptionDetails) => void
  onInspectOption: (option: ItineraryOptionDetails) => void
  currentInspectedId: string
}

const STYLE_ICONS: Record<string, string> = {
  relaxed: '☕',
  balanced: '⚖️',
  adventure: '🧗',
}

export default function AlternativeOptionCards({
  alternatives,
  selectedOptionId,
  onChooseOption,
  onInspectOption,
  currentInspectedId,
}: AlternativeOptionCardsProps) {
  if (alternatives.length === 0) return null

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xl font-bold tracking-tight text-navy">
          Want to explore other experiences?
        </h3>
        <p className="mt-1 text-xs text-ink/70">
          These approved alternative itineraries are also available for your group. You can preview their day-wise schedules or select one as your preferred plan.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {alternatives.map((opt) => {
          const isSelected = opt.option_id === selectedOptionId
          const isCurrentlyViewing = opt.option_id === currentInspectedId
          const icon = STYLE_ICONS[opt.style] || '🗺️'

          return (
            <div
              key={opt.option_id}
              className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-xs transition-all ${
                isSelected
                  ? 'border-sage ring-2 ring-sage/30'
                  : isCurrentlyViewing
                  ? 'border-navy ring-1 ring-navy/20 bg-cream/30'
                  : 'border-navy/10 hover:border-navy/30'
              }`}
            >
              <div>
                {/* Header */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream text-xl border border-navy/10">
                      {icon}
                    </span>
                    <div>
                      <h4 className="text-base font-bold text-navy">
                        {opt.title}
                      </h4>
                      <span className="text-[10px] text-ink/40 uppercase font-mono">
                        {opt.option_id}
                      </span>
                    </div>
                  </div>

                  {isSelected && (
                    <span className="rounded-md bg-sage text-cream px-2.5 py-0.5 text-xs font-bold">
                      ✓ Selected
                    </span>
                  )}
                </div>

                <p className="text-xs text-ink/70 line-clamp-2 leading-relaxed">
                  {opt.summary}
                </p>

                {/* Parameters Pill Grid */}
                <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-lg bg-cream p-2.5 text-[11px] border border-navy/10">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-ink/50 block">Pace</span>
                    <span className="font-semibold text-navy">{opt.travel_pace_label.split(' ')[0]}</span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-ink/50 block">Walking</span>
                    <span className="font-semibold text-navy">{opt.walking_intensity}</span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-ink/50 block">Free Time</span>
                    <span className="font-semibold text-navy">{opt.free_time_label.split(' ')[0]}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 pt-3 border-t border-navy/10 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onInspectOption(opt)}
                  className="text-xs font-semibold text-sage hover:text-sage-dark hover:underline cursor-pointer"
                >
                  {isCurrentlyViewing ? 'Viewing Below ↓' : 'View Itinerary →'}
                </button>

                <Button
                  size="sm"
                  variant={isSelected ? 'secondary' : 'outline'}
                  onClick={() => onChooseOption(opt)}
                  className="text-xs font-bold"
                >
                  {isSelected ? '✓ Chosen Plan' : 'Choose This'}
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
