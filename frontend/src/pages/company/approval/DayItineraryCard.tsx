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
  sightseeing: 'bg-cream text-navy border-navy/20',
  nature: 'bg-mint/50 text-sage-dark border-sage/30',
  culture: 'bg-sun/40 text-navy border-sun-dark/40',
  adventure: 'bg-cream text-navy border-navy/30',
  culinary: 'bg-mint/30 text-navy border-sage/20',
  relaxation: 'bg-mint/60 text-navy border-sage/30',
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
    <div className="rounded-xl border border-navy/10 bg-white shadow-xs overflow-hidden transition-all duration-200">
      {/* Day Header Bar */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex cursor-pointer select-none items-center justify-between border-b border-navy/10 bg-cream/70 px-5 py-4 hover:bg-cream transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy font-bold text-sm text-cream shadow-xs">
            {day.day_number}
          </span>
          <div>
            <h3 className="text-base font-bold text-navy">
              Day {day.day_number}
            </h3>
            <p className="text-xs text-ink/60">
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
            className="text-xs font-semibold text-sage hover:text-sage-dark hover:bg-mint/30"
          >
            + Add Activity
          </Button>

          <button
            type="button"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-ink/40 hover:bg-cream hover:text-navy"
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
            <div className="rounded-xl border border-dashed border-navy/20 bg-cream/40 p-8 text-center">
              <p className="text-sm font-medium text-ink/70">No activities scheduled for Day {day.day_number}</p>
              <p className="mt-1 text-xs text-ink/40">Add an activity or adjust the itinerary schedule.</p>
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
            <div className="relative pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-navy/15 space-y-4">
              {day.activities.map((act) => {
                const loc = getLocationName(act.location)
                const categoryClass =
                  CATEGORY_TAG_STYLES[act.category.toLowerCase()] ||
                  'bg-cream text-navy border-navy/20'

                return (
                  <div key={act.activity_id} className="relative group">
                    {/* Timeline Node Bullet */}
                    <div
                      className={`absolute -left-6 top-3 h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs ${
                        act.is_fixed ? 'bg-navy ring-2 ring-navy/20' : 'bg-sage ring-2 ring-sage/20'
                      }`}
                      title={act.is_fixed ? 'Fixed Group Activity' : 'Flexible Activity'}
                    />

                    {/* Activity Card */}
                    <div className="rounded-xl border border-navy/10 bg-white p-4 shadow-xs transition-all hover:border-navy/30 hover:shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        {/* Left Info */}
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Timing */}
                            <span className="font-mono text-xs font-semibold text-navy bg-cream px-2 py-0.5 rounded border border-navy/10">
                              {act.start_time} – {act.end_time}
                            </span>
                            <span className="text-xs text-ink/50">
                              ({act.duration} mins)
                            </span>

                            {/* Category Badge */}
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${categoryClass}`}
                            >
                              {act.category}
                            </span>

                            {/* Fixed vs Flexible Indicator */}
                            {act.is_fixed ? (
                              <span className="rounded-md bg-navy px-2.5 py-0.5 text-[10px] font-semibold text-cream tracking-wide uppercase">
                                Fixed
                              </span>
                            ) : (
                              <span className="rounded-md bg-cream border border-navy/10 px-2.5 py-0.5 text-[10px] font-medium text-ink/70">
                                Flexible
                              </span>
                            )}
                          </div>

                          <h4 className="text-base font-bold text-navy group-hover:text-sage transition-colors">
                            {act.name}
                          </h4>

                          {act.description && (
                            <p className="text-xs text-ink/70 leading-relaxed">
                              {act.description}
                            </p>
                          )}

                          {loc && (
                            <div className="flex items-center gap-1.5 text-xs text-ink/60 pt-1">
                              <span className="text-sage">📍</span>
                              <span>{loc}</span>
                              <span className="text-navy/20">•</span>
                              <span className="font-mono text-[10px] text-ink/40">
                                ID: {act.activity_id}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2 sm:self-start border-t sm:border-t-0 pt-2 sm:pt-0 border-navy/10">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onEditActivity(act, day.day_number)}
                            className="text-xs px-2.5 py-1 text-ink/70 hover:text-navy hover:bg-cream"
                          >
                            ✏️ Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onDeleteActivity(act, day.day_number)}
                            className="text-xs px-2.5 py-1 text-flame-dark hover:text-flame hover:bg-flame/10"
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
