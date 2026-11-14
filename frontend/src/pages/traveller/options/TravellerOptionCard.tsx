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
    borderActive: string
    accentColor: string
  }
> = {
  relaxed: {
    icon: '☕',
    borderActive: 'border-sage ring-2 ring-sage/30',
    accentColor: 'text-sage',
  },
  balanced: {
    icon: '⚖️',
    borderActive: 'border-navy ring-2 ring-navy/20',
    accentColor: 'text-navy',
  },
  adventure: {
    icon: '🧗',
    borderActive: 'border-sun-dark ring-2 ring-sun/40',
    accentColor: 'text-sun-dark',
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
      className={`group relative flex flex-col justify-between rounded-xl border bg-white p-6 transition-all duration-200 shadow-xs hover:shadow-sm ${
        isSelected
          ? `${theme.borderActive} shadow-sm ring-2`
          : 'border-navy/10 hover:border-navy/30'
      }`}
    >
      <div>
        {/* Top Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-cream text-2xl border border-navy/10 shadow-xs">
              {theme.icon}
            </span>
            <div>
              <span className="font-mono text-[10px] text-ink/40 block uppercase">
                {option.option_id}
              </span>
              <h3 className="text-xl font-bold text-navy">{option.title}</h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isRecommended && (
              <Badge variant="warning" className="text-[11px] font-bold">
                ★ Quiz Match
              </Badge>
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
        <p className="text-xs text-ink/70 leading-relaxed line-clamp-3">
          {option.summary}
        </p>

        {/* Quick Parameters Grid */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-lg bg-cream p-3.5 text-xs border border-navy/10">
          <div>
            <span className="text-[10px] uppercase font-semibold text-ink/50 block">
              Trip Duration
            </span>
            <span className="font-bold text-navy">
              {option.days.length} Days ({totalActivities} activities)
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-semibold text-ink/50 block">
              Daily Density
            </span>
            <span className="font-bold text-navy">
              {option.daily_activity_count}
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-semibold text-ink/50 block">
              Walking Intensity
            </span>
            <span className="font-bold text-navy">
              {option.walking_intensity} Walking
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-semibold text-ink/50 block">
              Travel Pace
            </span>
            <span className="font-bold text-navy">
              {option.travel_pace_label}
            </span>
          </div>

          <div className="col-span-2 pt-1 border-t border-navy/10">
            <span className="text-[10px] uppercase font-semibold text-ink/50 block">
              Free-Time Availability
            </span>
            <span className="font-medium text-ink/80">
              {option.free_time_label}
            </span>
          </div>
        </div>

        {/* Key Highlights */}
        <div className="mt-5">
          <span className="text-xs font-bold uppercase tracking-wider text-ink/50 block mb-2">
            Signature Highlights
          </span>
          <ul className="space-y-1.5 text-xs text-ink/80">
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
      <div className="mt-6 pt-4 border-t border-navy/10 flex flex-col gap-2.5">
        <Button
          variant={isSelected ? 'secondary' : 'primary'}
          size="md"
          onClick={onChooseOption}
          className="w-full font-bold shadow-xs"
        >
          {isSelected ? '✓ Your Selected Option' : 'Choose This Option'}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onViewFullItinerary}
          className="w-full text-xs font-semibold"
        >
          View Full Itinerary →
        </Button>
      </div>
    </div>
  )
}
