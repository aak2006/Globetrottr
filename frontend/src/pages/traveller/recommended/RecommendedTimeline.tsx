import { useState } from 'react'
import type { ItineraryOptionDetails } from '../../../types/travellerOptions'

interface RecommendedTimelineProps {
  option: ItineraryOptionDetails
  isRecommended: boolean
  onResetToRecommended?: () => void
}

const CATEGORY_COLORS: Record<string, string> = {
  sightseeing: 'bg-gray-100 text-[#172554] border-gray-200',
  nature: 'bg-emerald-50 text-[#1F2937] border-emerald-200',
  culture: 'bg-amber-50 text-[#172554] border-amber-200',
  adventure: 'bg-sky-50 text-[#172554] border-sky-200',
  culinary: 'bg-orange-50 text-[#1F2937] border-orange-200',
  relaxation: 'bg-teal-50 text-[#1F2937] border-teal-200',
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
  const [collapsedDays, setCollapsedDays] = useState<Record<number, boolean>>({})

  const toggleDay = (dayNumber: number) => {
    setCollapsedDays((prev) => ({ ...prev, [dayNumber]: !prev[dayNumber] }))
  }

  const allCollapsed =
    option.days.length > 0 && option.days.every((d) => Boolean(collapsedDays[d.day_number]))

  const toggleAllDays = () => {
    if (allCollapsed) {
      setCollapsedDays({})
    } else {
      const next: Record<number, boolean> = {}
      for (const d of option.days) {
        next[d.day_number] = true
      }
      setCollapsedDays(next)
    }
  }

  return (
    <div
      className="space-y-6 rounded-2xl border border-gray-200 bg-[#FFFFFF] p-5 sm:p-7 text-[#1F2937] shadow-xs"
      id="day-schedule"
    >
      {/* Schedule Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-bold text-[#172554]">
              {option.title} – Day-Wise Schedule
            </h3>
            {isRecommended ? (
              <span className="rounded-md bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-[#172554] border border-amber-200">
                ★ Matched Itinerary
              </span>
            ) : (
              <span className="rounded-md bg-gray-100 border border-gray-200 px-2.5 py-0.5 text-xs font-semibold text-[#1F2937]">
                Alternative Option Preview
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#4B5563]">
            {option.days.length} Days • Complete chronological activities with locations & timing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
          {option.days.length > 1 && (
            <button
              type="button"
              onClick={toggleAllDays}
              className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-[#172554] hover:bg-gray-100 cursor-pointer"
            >
              {allCollapsed ? 'Expand All Days' : 'Collapse All Days'}
            </button>
          )}

          {!isRecommended && onResetToRecommended && (
            <button
              type="button"
              onClick={onResetToRecommended}
              className="text-xs font-bold text-[#172554] hover:underline cursor-pointer"
            >
              ← View Recommended Itinerary
            </button>
          )}
        </div>
      </div>

      {/* Days List */}
      <div className="space-y-6">
        {option.days.map((day) => {
          const dateStr = MOCK_DATES[day.day_number] || `Day ${day.day_number}`
          const isCollapsed = Boolean(collapsedDays[day.day_number])

          return (
            <div
              key={day.day_number}
              className="rounded-xl border border-gray-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-xs"
            >
              {/* Day Header */}
              <button
                type="button"
                onClick={() => toggleDay(day.day_number)}
                aria-expanded={!isCollapsed}
                className={`flex w-full items-center justify-between gap-3 text-left cursor-pointer ${
                  isCollapsed ? '' : 'border-b border-gray-200 pb-4 mb-5'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#172554] font-bold text-white text-base shadow-xs">
                    {day.day_number}
                  </span>
                  <div>
                    <h4 className="text-base font-bold text-[#172554]">
                      Day {day.day_number}
                    </h4>
                    <p className="text-xs text-[#4B5563]">{dateStr}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-[#4B5563]">
                    {day.activities.length} Activities
                  </span>
                  <span className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-semibold text-[#172554]">
                    {isCollapsed ? 'Show' : 'Hide'}
                  </span>
                </div>
              </button>

              {/* Timeline Items */}
              {!isCollapsed && (
                <div className="relative pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-gray-200 space-y-4">
                  {day.activities.map((act) => {
                    const loc = act.location?.name ?? ''
                    const categoryClass =
                      CATEGORY_COLORS[act.category.toLowerCase()] ||
                      'bg-gray-100 text-[#172554] border-gray-200'

                    return (
                      <div key={act.activity_id} className="relative group">
                        {/* Timeline Bullet */}
                        <div
                          className={`absolute -left-6 top-3 h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs ${
                            act.is_fixed
                              ? 'bg-[#172554] ring-2 ring-[#172554]/20'
                              : 'bg-[#4B5563] ring-2 ring-gray-300'
                          }`}
                          title={act.is_fixed ? 'Fixed Group Activity' : 'Flexible Activity'}
                        />

                        {/* Card Content */}
                        <div className="rounded-xl border border-gray-200 bg-[#FFFFFF] p-4 sm:p-5 transition-colors hover:border-gray-300">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-[#4B5563] bg-gray-50 px-2.5 py-0.5 rounded-md border border-gray-200">
                                {act.start_time
                                  ? `${act.start_time}${act.end_time ? ` – ${act.end_time}` : ''}`
                                  : 'Time TBC'}
                              </span>
                              <span className="text-xs font-medium text-[#4B5563]">
                                ({act.duration} mins)
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-md border px-2.5 py-0.5 text-xs font-medium capitalize ${categoryClass}`}
                              >
                                {act.category}
                              </span>
                              {act.is_fixed ? (
                                <span className="rounded-md bg-[#172554] px-2.5 py-0.5 text-[10px] font-semibold text-white tracking-wide uppercase">
                                  Fixed Milestone
                                </span>
                              ) : (
                                <span className="rounded-md bg-gray-100 border border-gray-200 px-2 py-0.5 text-[10px] font-medium text-[#1F2937]">
                                  Flexible
                                </span>
                              )}
                            </div>
                          </div>

                          <h5 className="mt-2.5 text-base font-bold text-[#1F2937]">
                            {act.name}
                          </h5>

                          {act.description && (
                            <p className="mt-1.5 text-xs text-[#4B5563] leading-relaxed">
                              {act.description}
                            </p>
                          )}

                          {loc && (
                            <div className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                              <span>Location: {loc}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
