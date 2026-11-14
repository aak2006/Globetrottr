import { Button } from '../../../components/ui'
import type { ItineraryOptionDetails } from '../../../types/travellerOptions'

interface OptionsCompareTableProps {
  options: ItineraryOptionDetails[]
  selectedOptionId: string | null
  onChooseOption: (option: ItineraryOptionDetails) => void
  onViewFullItinerary: (option: ItineraryOptionDetails) => void
}

const COMPARISON_ROWS = [
  { key: 'travel_pace', label: 'Travel Pace', icon: '⏳' },
  { key: 'activity_intensity', label: 'Activity Intensity', icon: '⚡' },
  { key: 'walking_level', label: 'Walking Level', icon: '👟' },
  { key: 'free_time', label: 'Free Time & Rest', icon: '🛋️' },
  { key: 'sightseeing', label: 'Sightseeing Focus', icon: '📸' },
  { key: 'adventure', label: 'Adventure Activities', icon: '🧗' },
  { key: 'relaxation', label: 'Relaxation & Leisure', icon: '☕' },
] as const

export default function OptionsCompareTable({
  options,
  selectedOptionId,
  onChooseOption,
  onViewFullItinerary,
}: OptionsCompareTableProps) {
  return (
    <div className="rounded-xl border border-navy/10 bg-white shadow-xs overflow-hidden">
      {/* Header */}
      <div className="border-b border-navy/10 bg-cream/70 p-6">
        <h3 className="text-xl font-bold text-navy">
          Compare All 3 Itinerary Styles
        </h3>
        <p className="mt-1 text-xs text-ink/70">
          Side-by-side comparison to help you choose the pace and experiences that fit your travel habits.
        </p>
      </div>

      {/* Responsive Horizontal Scroll Container */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-navy/10 bg-cream/40">
              <th className="p-4 font-semibold text-ink/60 uppercase tracking-wider w-1/4">
                Feature / Dimension
              </th>
              {options.map((opt) => (
                <th
                  key={opt.option_id}
                  className={`p-4 w-1/4 ${
                    opt.option_id === selectedOptionId
                      ? 'bg-mint/30 text-navy font-bold'
                      : 'text-navy font-semibold'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{opt.title}</span>
                    {opt.option_id === selectedOptionId && (
                      <span className="rounded-md bg-sage text-cream px-2 py-0.5 text-[10px] font-bold">
                        Selected
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-ink/60 font-normal block mt-0.5">
                    {opt.tagline}
                  </span>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-navy/10">
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.key} className="hover:bg-cream/40 transition-colors">
                <td className="p-4 font-semibold text-navy flex items-center gap-2">
                  <span>{row.icon}</span>
                  <span>{row.label}</span>
                </td>
                {options.map((opt) => {
                  const val = opt.comparison_metrics[row.key]
                  const isSelected = opt.option_id === selectedOptionId
                  return (
                    <td
                      key={opt.option_id}
                      className={`p-4 leading-relaxed ${
                        isSelected ? 'bg-mint/20 font-medium text-navy' : 'text-ink/80'
                      }`}
                    >
                      {val}
                    </td>
                  )
                })}
              </tr>
            ))}

            {/* Daily schedule row */}
            <tr className="hover:bg-cream/40 transition-colors">
              <td className="p-4 font-semibold text-navy flex items-center gap-2">
                <span>📅</span>
                <span>Daily Activity Count</span>
              </td>
              {options.map((opt) => (
                <td
                  key={opt.option_id}
                  className={`p-4 font-bold ${
                    opt.option_id === selectedOptionId ? 'bg-mint/20 text-navy' : 'text-navy'
                  }`}
                >
                  {opt.daily_activity_count}
                </td>
              ))}
            </tr>

            {/* Actions footer row */}
            <tr className="bg-cream/30">
              <td className="p-4 font-semibold text-ink/60">Actions</td>
              {options.map((opt) => {
                const isSelected = opt.option_id === selectedOptionId
                return (
                  <td
                    key={opt.option_id}
                    className={`p-4 ${isSelected ? 'bg-mint/30' : ''}`}
                  >
                    <div className="flex flex-col gap-2">
                      <Button
                        size="sm"
                        variant={isSelected ? 'secondary' : 'primary'}
                        onClick={() => onChooseOption(opt)}
                        className="w-full text-xs font-bold"
                      >
                        {isSelected ? '✓ Selected' : 'Choose This'}
                      </Button>
                      <button
                        type="button"
                        onClick={() => onViewFullItinerary(opt)}
                        className="text-xs font-semibold text-sage hover:text-sage-dark hover:underline text-center cursor-pointer py-1"
                      >
                        View Full Schedule →
                      </button>
                    </div>
                  </td>
                )
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
