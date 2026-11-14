import type { ItineraryOptionDetails } from '../../../types/travellerOptions'
import { getLocationName } from '../../../types/approval'

interface RecommendedTimelineProps {
  option: ItineraryOptionDetails
  isRecommended: boolean
  onResetToRecommended?: () => void
}

const CATEGORY_COLORS: Record<string, string> = {
  sightseeing: 'bg-cream text-navy border-navy/20',
  nature: 'bg-mint/50 text-sage-dark border-sage/30',
  culture: 'bg-sun/40 text-navy border-sun-dark/40',
  adventure: 'bg-cream text-navy border-navy/30',
  culinary: 'bg-mint/30 text-navy border-sage/20',
  relaxation: 'bg-mint/60 text-navy border-sage/30',
}

const MOCK_DATES: Record<number, string> = {
  1: 'Friday, Dec 4, 2026',
  2: 'Saturday, Dec 5, 2026',
  3: 'Sunday, Dec 6, 2026',
}

export default function RecommendedTimeline({
  option,
  isRecommended,
  onResetToRecommended,
}: RecommendedTimelineProps) {
  return (
    <div className="space-y-6" id="day-schedule">
      {/* Schedule Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-navy/10 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-bold text-navy">
              {option.title} – Day-Wise Schedule
            </h3>
            {isRecommended ? (
              <span className="rounded-md bg-sun/40 px-2.5 py-0.5 text-xs font-bold text-navy border border-sun-dark/30">
                ★ Matched Itinerary
              </span>
            ) : (
              <span className="rounded-md bg-cream border border-navy/10 px-2.5 py-0.5 text-xs font-semibold text-ink/70">
                Alternative Option Preview
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-ink/60">
            {option.days.length} Days • Complete chronological activities with locations & timing.
          </p>
        </div>

        {!isRecommended && onResetToRecommended && (
          <button
            type="button"
            onClick={onResetToRecommended}
            className="text-xs font-bold text-sage hover:text-sage-dark hover:underline cursor-pointer self-start sm:self-center"
          >
            ← View Recommended Itinerary
          </button>
        )}
      </div>

      {/* Days List */}
      <div className="space-y-6">
        {option.days.map((day) => {
          const dateStr = MOCK_DATES[day.day_number] || `Day ${day.day_number}`

          return (
            <div
              key={day.day_number}
              className="rounded-xl border border-navy/10 bg-white p-6 sm:p-7 shadow-xs"
            >
              {/* Day Header */}
              <div className="flex items-center justify-between border-b border-navy/10 pb-4 mb-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy font-bold text-cream text-base shadow-xs">
                    {day.day_number}
                  </span>
                  <div>
                    <h4 className="text-base font-bold text-navy">
                      Day {day.day_number}
                    </h4>
                    <p className="text-xs text-ink/60">{dateStr}</p>
                  </div>
                </div>

                <span className="text-xs font-medium text-ink/60">
                  {day.activities.length} Activities
                </span>
              </div>

              {/* Timeline Items */}
              <div className="relative pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-navy/15 space-y-4">
                {day.activities.map((act) => {
                  const loc = getLocationName(act.location)
                  const categoryClass =
                    CATEGORY_COLORS[act.category.toLowerCase()] ||
                    'bg-cream text-navy border-navy/20'

                  return (
                    <div key={act.activity_id} className="relative group">
                      {/* Timeline Bullet */}
                      <div
                        className={`absolute -left-6 top-3 h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs ${
                          act.is_fixed
                            ? 'bg-navy ring-2 ring-navy/20'
                            : 'bg-sage ring-2 ring-sage/20'
                        }`}
                        title={act.is_fixed ? 'Fixed Group Activity' : 'Flexible Activity'}
                      />

                      {/* Card Content */}
                      <div className="rounded-xl border border-navy/10 bg-cream/40 p-4 transition-all hover:border-navy/20 hover:bg-cream/70">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-navy bg-cream px-2.5 py-0.5 rounded-md border border-navy/10">
                              {act.start_time} – {act.end_time}
                            </span>
                            <span className="text-xs text-ink/50">
                              ({act.duration} mins)
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-md border px-2.5 py-0.5 text-xs font-medium capitalize ${categoryClass}`}
                            >
                              {act.category}
                            </span>
                            {act.is_fixed ? (
                              <span className="rounded-md bg-navy px-2.5 py-0.5 text-[10px] font-semibold text-cream tracking-wide uppercase">
                                Fixed Milestone
                              </span>
                            ) : (
                              <span className="rounded-md bg-cream border border-navy/10 px-2 py-0.5 text-[10px] font-medium text-ink/70">
                                Flexible
                              </span>
                            )}
                          </div>
                        </div>

                        <h5 className="mt-2 text-base font-bold text-navy">
                          {act.name}
                        </h5>

                        {act.description && (
                          <p className="mt-1 text-xs text-ink/70 leading-relaxed">
                            {act.description}
                          </p>
                        )}

                        {loc && (
                          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-ink/60">
                            <span className="text-sage">📍</span>
                            <span>{loc}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
