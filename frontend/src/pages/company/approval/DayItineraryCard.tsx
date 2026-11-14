import { useState } from 'react'
import { ActivityBadge, Button } from '../../../components/ui'
import type { ApprovalDay, ApprovalActivity } from '../../../types/approval'
import type { StyleTheme } from './styleTheme'
import { FALLBACK_THEME } from './styleTheme'
import { getLocationName } from '../../../types/approval'

interface DayItineraryCardProps {
  day: ApprovalDay
  onEditActivity: (activity: ApprovalActivity, dayNumber: number) => void
  onDeleteActivity: (activity: ApprovalActivity, dayNumber: number) => void
  onAddActivity: (dayNumber: number) => void
  initiallyExpanded?: boolean
  /** Colours of the selected option, so days match the card and bar above */
  theme?: StyleTheme
}

export default function DayItineraryCard({
  day,
  onEditActivity,
  onDeleteActivity,
  onAddActivity,
  initiallyExpanded = true,
  theme = FALLBACK_THEME,
}: DayItineraryCardProps) {
  const [isExpanded, setIsExpanded] = useState(initiallyExpanded)

  return (
    <div className={`overflow-hidden rounded-xl border transition-all duration-200 ${theme.day}`}>
      {/* Day Header Bar */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className={`flex cursor-pointer select-none items-center justify-between border-b px-5 py-4 transition-opacity hover:opacity-90 ${theme.dayHeader}`}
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
              {day.activities.length} {day.activities.length === 1 ? 'activity' : 'activities'}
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
            + Add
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
            <div className="rounded-xl border border-dashed border-navy/20 bg-cream p-8 text-center">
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
            <ul className={`divide-y ${theme.divider}`}>
              {day.activities.map((act) => {
                const loc = getLocationName(act.location)

                return (
                  <li key={act.activity_id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-navy">
                          {act.start_time} – {act.end_time}
                        </span>
                        <ActivityBadge type={act.is_fixed ? 'fixed' : 'flexible'} />
                      </div>
                      <h4 className="text-base font-bold text-navy">{act.name}</h4>
                      <p className="text-xs text-ink/60">
                        <span className="capitalize">{act.category}</span>
                        {loc && ` · ${loc}`}
                      </p>
                      {act.description && (
                        <p className="line-clamp-2 text-sm text-ink/70">{act.description}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onEditActivity(act, day.day_number)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onDeleteActivity(act, day.day_number)}
                        className="text-flame-dark hover:bg-flame/10"
                      >
                        Remove
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
