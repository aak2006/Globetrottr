import { useState } from 'react'
import { Button } from '../../../components/ui'
import type { ApprovalDay, ApprovalActivity } from '../../../types/approval'
import { getLocationName } from '../../../types/approval'

interface DayItineraryCardProps {
  day: ApprovalDay
  onEditActivity: (activity: ApprovalActivity, dayNumber: number) => void
  onDeleteActivity: (activity: ApprovalActivity, dayNumber: number) => void
  onAddActivity: (dayNumber: number) => void
  initiallyExpanded?: boolean
}

const CATEGORY_TAG_STYLES: Record<string, string> = {
  sightseeing: 'bg-blue-50 text-blue-700 border-blue-200',
  nature: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  culture: 'bg-purple-50 text-purple-700 border-purple-200',
  adventure: 'bg-amber-50 text-amber-800 border-amber-200',
  culinary: 'bg-rose-50 text-rose-700 border-rose-200',
  relaxation: 'bg-teal-50 text-teal-700 border-teal-200',
}

export default function DayItineraryCard({
  day,
  onEditActivity,
  onDeleteActivity,
  onAddActivity,
  initiallyExpanded = true,
}: DayItineraryCardProps) {
  const [isExpanded, setIsExpanded] = useState(initiallyExpanded)

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden transition-all duration-200">
      {/* Day Header Bar */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex cursor-pointer select-none items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-4 hover:bg-slate-100/70"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 font-bold text-sm text-white shadow-xs">
            {day.day_number}
          </span>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Day {day.day_number}
            </h3>
            <p className="text-xs text-slate-500">
              {day.activities.length} {day.activities.length === 1 ? 'activity scheduled' : 'activities scheduled'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation()
              onAddActivity(day.day_number)
            }}
            className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:bg-brand-50"
          >
            + Add Activity
          </Button>

          <button
            type="button"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
            aria-label={isExpanded ? 'Collapse Day' : 'Expand Day'}
          >
            <span className={`transform transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>
              ▼
            </span>
          </button>
        </div>
      </div>

      {/* Activities Timeline */}
      {isExpanded && (
        <div className="p-5">
          {day.activities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
              <p className="text-sm font-medium text-slate-600">No activities scheduled for Day {day.day_number}</p>
              <p className="mt-1 text-xs text-slate-400">Add an activity or adjust the itinerary schedule.</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onAddActivity(day.day_number)}
                className="mt-3 text-xs"
              >
                + Add Activity to Day {day.day_number}
              </Button>
            </div>
          ) : (
            <div className="relative pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 space-y-4">
              {day.activities.map((act) => {
                const loc = getLocationName(act.location)
                const categoryClass =
                  CATEGORY_TAG_STYLES[act.category.toLowerCase()] ||
                  'bg-slate-100 text-slate-700 border-slate-200'

                return (
                  <div key={act.activity_id} className="relative group">
                    {/* Timeline Node Bullet */}
                    <div
                      className={`absolute -left-6 top-3 h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs ${
                        act.is_fixed ? 'bg-brand-600 ring-2 ring-brand-200' : 'bg-emerald-500'
                      }`}
                      title={act.is_fixed ? 'Fixed Group Activity' : 'Flexible Activity'}
                    />

                    {/* Activity Card */}
                    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs transition-all hover:border-slate-300 hover:shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        {/* Left Info */}
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Timing */}
                            <span className="font-mono text-xs font-semibold text-brand-700 bg-brand-50 px-2 py-0.5 rounded border border-brand-100">
                              {act.start_time} – {act.end_time}
                            </span>
                            <span className="text-xs text-slate-500">
                              ({act.duration} mins)
                            </span>

                            {/* Category Badge */}
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${categoryClass}`}
                            >
                              {act.category}
                            </span>

                            {/* Fixed vs Flexible Indicator */}
                            {act.is_fixed ? (
                              <span className="rounded-full bg-brand-700 px-2.5 py-0.5 text-[10px] font-semibold text-white tracking-wide uppercase">
                                Fixed
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                                Flexible
                              </span>
                            )}
                          </div>

                          <h4 className="text-base font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                            {act.name}
                          </h4>

                          {act.description && (
                            <p className="text-sm text-slate-600 leading-relaxed">
                              {act.description}
                            </p>
                          )}

                          {loc && (
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                              <span className="text-brand-500">📍</span>
                              <span>{loc}</span>
                              <span className="text-slate-300">•</span>
                              <span className="font-mono text-[10px] text-slate-400">
                                ID: {act.activity_id}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2 sm:self-start border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onEditActivity(act, day.day_number)}
                            className="text-xs px-2.5 py-1 text-slate-700 hover:text-brand-600 hover:bg-brand-50"
                          >
                            ✏️ Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onDeleteActivity(act, day.day_number)}
                            className="text-xs px-2.5 py-1 text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            🗑️ Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
