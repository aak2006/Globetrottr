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
    <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="border-b border-slate-100 bg-slate-50/70 p-6">
        <h3 className="text-xl font-bold text-slate-900">
          Compare All 3 Itinerary Styles
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Side-by-side comparison to help you choose the pace and experiences that fit your travel habits.
        </p>
      </div>

      {/* Responsive Horizontal Scroll Container */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/40">
              <th className="p-4 font-semibold text-slate-500 uppercase tracking-wider w-1/4">
                Feature / Dimension
              </th>
              {options.map((opt) => (
                <th
                  key={opt.option_id}
                  className={`p-4 w-1/4 ${
                    opt.option_id === selectedOptionId
                      ? 'bg-brand-50/50 text-brand-900 font-bold'
                      : 'text-slate-800 font-semibold'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{opt.title}</span>
                    {opt.option_id === selectedOptionId && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-800 font-bold">
                        Selected
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500 font-normal block mt-0.5">
                    {opt.tagline}
                  </span>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.key} className="hover:bg-slate-50/50 transition-colors">
                <td className="p-4 font-medium text-slate-700 flex items-center gap-2">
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
                        isSelected ? 'bg-brand-50/20 font-medium text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      {val}
                    </td>
                  )
                })}
              </tr>
            ))}

            {/* Daily schedule row */}
            <tr className="hover:bg-slate-50/50 transition-colors">
              <td className="p-4 font-medium text-slate-700 flex items-center gap-2">
                <span>📅</span>
                <span>Daily Activity Count</span>
              </td>
              {options.map((opt) => (
                <td
                  key={opt.option_id}
                  className={`p-4 font-semibold ${
                    opt.option_id === selectedOptionId ? 'bg-brand-50/20 text-brand-900' : 'text-slate-800'
                  }`}
                >
                  {opt.daily_activity_count}
                </td>
              ))}
            </tr>

            {/* Actions footer row */}
            <tr className="bg-slate-50/40">
              <td className="p-4 font-semibold text-slate-500">Actions</td>
              {options.map((opt) => {
                const isSelected = opt.option_id === selectedOptionId
                return (
                  <td
                    key={opt.option_id}
                    className={`p-4 ${isSelected ? 'bg-brand-50/40' : ''}`}
                  >
                    <div className="flex flex-col gap-2">
                      <Button
                        size="sm"
                        variant={isSelected ? 'secondary' : 'primary'}
                        onClick={() => onChooseOption(opt)}
                        className={`w-full text-xs font-bold ${
                          isSelected ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''
                        }`}
                      >
                        {isSelected ? '✓ Selected' : 'Choose This'}
                      </Button>
                      <button
                        type="button"
                        onClick={() => onViewFullItinerary(opt)}
                        className="text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline text-center cursor-pointer py-1"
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
