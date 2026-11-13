import { Badge, Button } from '../../../components/ui'
import type { ItineraryOptionDetails } from '../../../types/travellerOptions'
import type { ItineraryStyle } from '../../../types/approval'

interface TravellerOptionCardProps {
  option: ItineraryOptionDetails
  isSelected: boolean
  isRecommended: boolean
  onViewFullItinerary: () => void
  onChooseOption: () => void
}

const STYLE_THEMES: Record<
  ItineraryStyle,
  {
    icon: string
    badgeBg: string
    borderActive: string
    accentColor: string
    headerGradient: string
  }
> = {
  relaxed: {
    icon: '☕',
    badgeBg: 'bg-teal-50 text-teal-800 border-teal-200',
    borderActive: 'border-teal-500 ring-2 ring-teal-200',
    accentColor: 'text-teal-700',
    headerGradient: 'from-teal-500/10 to-emerald-500/5',
  },
  balanced: {
    icon: '⚖️',
    badgeBg: 'bg-brand-50 text-brand-800 border-brand-200',
    borderActive: 'border-brand-500 ring-2 ring-brand-200',
    accentColor: 'text-brand-600',
    headerGradient: 'from-brand-500/10 to-sky-500/5',
  },
  adventure: {
    icon: '🧗',
    badgeBg: 'bg-amber-50 text-amber-900 border-amber-200',
    borderActive: 'border-amber-500 ring-2 ring-amber-200',
    accentColor: 'text-amber-700',
    headerGradient: 'from-amber-500/10 to-orange-500/5',
  },
}

export default function TravellerOptionCard({
  option,
  isSelected,
  isRecommended,
  onViewFullItinerary,
  onChooseOption,
}: TravellerOptionCardProps) {
  const theme = STYLE_THEMES[option.style]
  const totalActivities = option.days.reduce(
    (acc, d) => acc + d.activities.length,
    0
  )

  return (
    <div
      className={`group relative flex flex-col justify-between rounded-3xl border bg-white p-6 transition-all duration-200 shadow-sm hover:shadow-md ${
        isSelected
          ? `${theme.borderActive} shadow-md ring-2`
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div>
        {/* Top Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-50 text-2xl border border-slate-100 shadow-2xs">
              {theme.icon}
            </span>
            <div>
              <span className="font-mono text-[10px] text-slate-400 block uppercase">
                {option.option_id}
              </span>
              <h3 className="text-xl font-bold text-slate-900">{option.title}</h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isRecommended && (
              <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-brand-900 shadow-2xs animate-pulse">
                ★ Quiz Match
              </span>
            )}
            {isSelected && (
              <Badge variant="success" className="text-xs font-bold">
                ✓ Selected
              </Badge>
            )}
          </div>
        </div>

        {/* Tagline & Summary */}
        <p className={`text-xs font-semibold ${theme.accentColor} mb-2`}>
          {option.tagline}
        </p>
        <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
          {option.summary}
        </p>

        {/* Quick Parameters Grid */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-2xl bg-slate-50 p-3.5 text-xs">
          <div>
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">
              Trip Duration
            </span>
            <span className="font-bold text-slate-800">
              {option.days.length} Days ({totalActivities} activities)
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">
              Daily Density
            </span>
            <span className="font-bold text-slate-800">
              {option.daily_activity_count}
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">
              Walking Intensity
            </span>
            <span className="font-bold text-slate-800">
              {option.walking_intensity} Walking
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">
              Travel Pace
            </span>
            <span className="font-bold text-slate-800">
              {option.travel_pace_label}
            </span>
          </div>

          <div className="col-span-2 pt-1 border-t border-slate-200/60">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">
              Free-Time Availability
            </span>
            <span className="font-medium text-slate-700">
              {option.free_time_label}
            </span>
          </div>
        </div>

        {/* Key Highlights */}
        <div className="mt-5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-2">
            Signature Highlights
          </span>
          <ul className="space-y-1.5 text-xs text-slate-600">
            {option.highlights.map((highlight, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className={`${theme.accentColor} font-bold text-sm leading-none`}>•</span>
                <span className="leading-tight">{highlight}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col gap-2.5">
        <Button
          variant={isSelected ? 'secondary' : 'primary'}
          size="md"
          onClick={onChooseOption}
          className={`w-full font-bold shadow-xs ${
            isSelected
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : ''
          }`}
        >
          {isSelected ? '✓ Your Selected Option' : 'Choose This Option'}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onViewFullItinerary}
          className="w-full text-xs font-semibold text-slate-700 hover:text-brand-600"
        >
          View Full Itinerary →
        </Button>
      </div>
    </div>
  )
}
