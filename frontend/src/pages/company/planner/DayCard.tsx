import { useState } from 'react'
import { ActivityBadge, Button } from '../../../components/ui'
import { getActivityKind } from '../../../lib/trips'
import type { Activity, Day } from '../../../types'

interface DayCardProps {
  day: Day
  initiallyExpanded?: boolean
  /** Omit the edit handlers for a read-only day (e.g. on the approve stage) */
  onEdit?: (activity: Activity, dayNumber: number) => void
  onRemove?: (activity: Activity, dayNumber: number) => void
  onAdd?: (dayNumber: number) => void
}

/** One collapsible day: plain cream band, activities show time, name, kind badge and location. */
export default function DayCard({ day, initiallyExpanded = true, onEdit, onRemove, onAdd }: DayCardProps) {
  const [isExpanded, setIsExpanded] = useState(initiallyExpanded)
  const editable = Boolean(onEdit && onRemove)
  const count = day.activities.length

  return (
    <div className="overflow-hidden rounded-xl border border-navy/10 bg-cream">
      <div className="flex items-center justify-between gap-3 border-b border-navy/10 px-5 py-3">
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          className="flex flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy text-sm font-bold text-cream">
            {day.day_number}
          </span>
          <span>
            <span className="block font-bold text-navy">Day {day.day_number}</span>
            <span className="block text-xs text-ink/60">
              {count === 0 ? 'Free day' : `${count} ${count === 1 ? 'activity' : 'activities'}`}
            </span>
          </span>
          <span aria-hidden="true" className={`ml-auto text-ink/40 transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
            ▾
          </span>
        </button>
        {onAdd && (
          <Button size="sm" variant="ghost" onClick={() => onAdd(day.day_number)}>
            + Add
          </Button>
        )}
      </div>

      {isExpanded && (
        <div className="px-5 py-4">
          {count === 0 ? (
            <p className="text-sm text-ink/60">No activities planned. Travellers have free time.</p>
          ) : (
            <ul className="divide-y divide-navy/10">
              {day.activities.map((act) => (
                <li
                  key={act.activity_id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-navy">
                        {act.start_time ? `${act.start_time}${act.end_time ? ` – ${act.end_time}` : ''}` : 'Time TBC'}
                      </span>
                      <ActivityBadge type={getActivityKind(act)} />
                    </div>
                    <h4 className="text-base font-bold text-navy">{act.name}</h4>
                    <p className="text-xs text-ink/60">
                      {act.location?.name || 'Location not specified'}
                      {(act.location?.latitude == null || act.location?.longitude == null) && (
                        <span className="ml-2 text-flame-dark">Location not verified</span>
                      )}
                    </p>
                  </div>
                  {editable && (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => onEdit?.(act, day.day_number)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onRemove?.(act, day.day_number)}
                        className="text-flame-dark hover:bg-flame/10"
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
