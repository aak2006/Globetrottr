import { Button, Badge } from '../../../components/ui'
import type { ItineraryOptionDetails } from '../../../types/travellerOptions'
import type { ItineraryStyle } from '../../../types/approval'

interface RecommendedHeroCardProps {
  option: ItineraryOptionDetails
  overallScore: number
  isSelected: boolean
  onChoose: () => void
  onScrollToSchedule: () => void
}

const STYLE_PALETTES: Record<
  ItineraryStyle,
  {
    themeBg: string
    badgeClass: string
    ringColor: string
    accentText: string
    icon: string
  }
> = {
  relaxed: {
    themeBg: 'bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-800',
    badgeClass: 'bg-teal-100 text-teal-900 border-teal-200',
    ringColor: 'ring-teal-300',
    accentText: 'text-teal-200',
    icon: '☕',
  },
  balanced: {
    themeBg: 'bg-gradient-to-br from-brand-600 via-brand-700 to-brand-800',
    badgeClass: 'bg-brand-100 text-brand-900 border-brand-200',
    ringColor: 'ring-brand-300',
    accentText: 'text-brand-200',
    icon: '⚖️',
  },
  adventure: {
    themeBg: 'bg-gradient-to-br from-amber-600 via-amber-700 to-orange-800',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    ringColor: 'ring-amber-300',
    accentText: 'text-amber-200',
    icon: '🧗',
  },
}

export default function RecommendedHeroCard({
  option,
  overallScore,
  isSelected,
  onChoose,
  onScrollToSchedule,
}: RecommendedHeroCardProps) {
  const palette = STYLE_PALETTES[option.style]
  const totalActivities = option.days.reduce((acc, d) => acc + d.activities.length, 0)

  return (
    <div
      className={`relative overflow-hidden rounded-3xl ${palette.themeBg} p-7 sm:p-10 text-white shadow-lg`}
    >
      {/* Decorative background glow */}
      <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        {/* Left Side: Badges & Headings */}
        <div className="space-y-3 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-brand-900 shadow-sm">
              <span>★</span> Top Recommendation
            </span>

            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm border border-white/20">
              <span>🎯</span> {overallScore}% Estimated Match
            </span>

            {isSelected && (
              <Badge variant="success" className="bg-emerald-500 text-white border-transparent font-bold">
                ✓ Currently Selected
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-3xl backdrop-blur-sm border border-white/20 shadow-xs">
              {palette.icon}
            </span>
            <div>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
                {option.title}
              </h2>
              <p className={`text-xs sm:text-sm font-semibold ${palette.accentText}`}>
                {option.tagline}
              </p>
            </div>
          </div>

          <p className="text-sm sm:text-base text-slate-100 leading-relaxed pt-1">
            {option.summary}
          </p>
        </div>

        {/* Right Side: Primary Call-to-Action */}
        <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 lg:min-w-[220px]">
          <Button
            size="lg"
            variant="secondary"
            onClick={onChoose}
            className={`font-bold text-sm shadow-md py-3.5 ${
              isSelected
                ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                : 'bg-white text-brand-900 hover:bg-brand-50'
            }`}
          >
            {isSelected ? '✓ Confirmed as Your Plan' : 'Choose This Itinerary →'}
          </Button>

          <Button
            size="md"
            variant="outline"
            onClick={onScrollToSchedule}
            className="border-white/30 text-white hover:bg-white/10 text-xs font-semibold py-2.5"
          >
            View Day-by-Day Schedule ↓
          </Button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="relative z-10 mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-white/15 pt-6 text-xs">
        <div className="rounded-2xl bg-black/15 p-3.5 backdrop-blur-xs border border-white/10">
          <span className="text-[10px] uppercase font-bold text-slate-300 block">
            Pacing & Tempo
          </span>
          <span className="font-bold text-white text-sm mt-0.5 block">
            {option.travel_pace_label}
          </span>
        </div>

        <div className="rounded-2xl bg-black/15 p-3.5 backdrop-blur-xs border border-white/10">
          <span className="text-[10px] uppercase font-bold text-slate-300 block">
            Walking Intensity
          </span>
          <span className="font-bold text-white text-sm mt-0.5 block">
            {option.walking_intensity} Walking
          </span>
        </div>

        <div className="rounded-2xl bg-black/15 p-3.5 backdrop-blur-xs border border-white/10">
          <span className="text-[10px] uppercase font-bold text-slate-300 block">
            Total Activities
          </span>
          <span className="font-bold text-white text-sm mt-0.5 block">
            {totalActivities} across {option.days.length} Days
          </span>
        </div>

        <div className="rounded-2xl bg-black/15 p-3.5 backdrop-blur-xs border border-white/10">
          <span className="text-[10px] uppercase font-bold text-slate-300 block">
            Free-Time Allocation
          </span>
          <span className="font-bold text-white text-sm mt-0.5 block">
            {option.free_time_label}
          </span>
        </div>
      </div>

      {/* Key Highlights Bar */}
      <div className="relative z-10 mt-5 rounded-2xl bg-black/20 p-4 border border-white/10">
        <span className="text-[11px] font-bold uppercase tracking-wider text-accent block mb-2">
          Key Itinerary Highlights
        </span>
        <div className="flex flex-wrap gap-2 text-xs text-white">
          {option.highlights.map((h, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs border border-white/10"
            >
              <span>•</span>
              <span>{h}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
