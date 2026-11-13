import { Button, Badge } from '../../../components/ui'
import type { ItineraryOptionDetails } from '../../../types/travellerOptions'
import { getLocationName } from '../../../types/approval'

interface DayWiseItineraryTimelineProps {
  option: ItineraryOptionDetails
  isSelected: boolean
  onBackToComparison: () => void
  onChooseOption: () => void
}

const CATEGORY_COLORS: Record<string, string> = {
  sightseeing: 'bg-blue-50 text-blue-700 border-blue-200',
  nature: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  culture: 'bg-purple-50 text-purple-700 border-purple-200',
  adventure: 'bg-amber-50 text-amber-800 border-amber-200',
  culinary: 'bg-rose-50 text-rose-700 border-rose-200',
  relaxation: 'bg-teal-50 text-teal-700 border-teal-200',
}

const MOCK_DATES: Record<number, string> = {
  1: 'Friday, Dec 4, 2026',
  2: 'Saturday, Dec 5, 2026',
  3: 'Sunday, Dec 6, 2026',
}

export default function DayWiseItineraryTimeline({
  option,
  isSelected,
  onBackToComparison,
  onChooseOption,
}: DayWiseItineraryTimelineProps) {
  const totalActivities = option.days.reduce(
    (acc, d) => acc + d.activities.length,
    0
  )

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Navigation & Action Banner */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBackToComparison}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer mb-2"
            >
              ← Back to All Options & Comparison
            </button>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {option.title} Full Schedule
              </h2>
              {isSelected ? (
                <Badge variant="success">✓ Currently Selected</Badge>
              ) : (
                <Badge variant="info">3 Days • {totalActivities} Activities</Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">{option.summary}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Button variant="ghost" onClick={onBackToComparison} size="sm">
              ← Back
            </Button>
            <Button
              variant={isSelected ? 'secondary' : 'primary'}
              size="md"
              onClick={onChooseOption}
              className={`font-bold shadow-xs ${
                isSelected ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''
              }`}
            >
              {isSelected ? '✓ Selected Option' : 'Choose This Option'}
            </Button>
          </div>
        </div>
      </div>

      {/* Day by Day Timelines */}
      <div className="space-y-6">
        {option.days.map((day) => {
          const dateStr = MOCK_DATES[day.day_number] || `Day ${day.day_number}`

          return (
            <div
              key={day.day_number}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              {/* Day Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-500 font-bold text-white text-base shadow-xs">
                    {day.day_number}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      Day {day.day_number}
                    </h3>
                    <p className="text-xs text-slate-500">{dateStr}</p>
                  </div>
                </div>

                <span className="text-xs font-medium text-slate-500">
                  {day.activities.length}{' '}
                  {day.activities.length === 1 ? 'Scheduled Activity' : 'Scheduled Activities'}
                </span>
              </div>

              {/* Activity Timeline Nodes */}
              {day.activities.length === 0 ? (
                <p className="py-6 text-center text-sm italic text-slate-400">
                  No activities scheduled for this day. Free time for travellers.
                </p>
              ) : (
                <div className="relative pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 space-y-4">
                  {day.activities.map((act) => {
                    const loc = getLocationName(act.location)
                    const categoryClass =
                      CATEGORY_COLORS[act.category.toLowerCase()] ||
                      'bg-slate-100 text-slate-700 border-slate-200'

                    return (
                      <div key={act.activity_id} className="relative group">
                        {/* Timeline Bullet Node */}
                        <div
                          className={`absolute -left-6 top-3 h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs ${
                            act.is_fixed
                              ? 'bg-brand-600 ring-2 ring-brand-200'
                              : 'bg-emerald-500'
                          }`}
                          title={act.is_fixed ? 'Fixed Group Activity' : 'Flexible Activity'}
                        />

                        {/* Activity Card */}
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 transition-all hover:border-slate-200 hover:bg-slate-50 hover:shadow-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {/* Time badge */}
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-md border border-brand-100">
                                {act.start_time} – {act.end_time}
                              </span>
                              <span className="text-xs text-slate-500">
                                ({act.duration} mins)
                              </span>
                            </div>

                            {/* Category & Fixed/Flexible Badges */}
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${categoryClass}`}
                              >
                                {act.category}
                              </span>
                              {act.is_fixed ? (
                                <span className="rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-semibold text-white tracking-wide uppercase">
                                  Fixed Milestone
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                  Flexible
                                </span>
                              )}
                            </div>
                          </div>

                          <h4 className="mt-2 text-base font-bold text-slate-900">
                            {act.name}
                          </h4>

                          {act.description && (
                            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                              {act.description}
                            </p>
                          )}

                          {loc && (
                            <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500">
                              <span className="text-brand-500">📍</span>
                              <span>{loc}</span>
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

      {/* Bottom Back / Select Controls */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-200">
        <Button variant="ghost" onClick={onBackToComparison}>
          ← Back to All Options & Comparison
        </Button>
        <Button
          variant={isSelected ? 'secondary' : 'primary'}
          onClick={onChooseOption}
          className={`font-bold ${
            isSelected ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''
          }`}
        >
          {isSelected ? '✓ Selected Option' : 'Choose This Option'}
        </Button>
      </div>
    </div>
  )
}
