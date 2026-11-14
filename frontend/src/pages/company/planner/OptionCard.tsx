import { ApprovalBadge } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import type { ItineraryOption } from '../../../types'
import { themeFor } from './styleTheme'

interface OptionCardProps {
  option: ItineraryOption
  isSelected: boolean
  onSelect: () => void
  /** Small dot when the option has unsaved edits */
  hasDraft?: boolean
}

/** Compact, tab-like selector for one generated option. Colours come from the shared style theme. */
export default function OptionCard({ option, isSelected, onSelect, hasDraft }: OptionCardProps) {
  const theme = themeFor(option.style)
  const activityCount = option.days.reduce((n, d) => n + d.activities.length, 0)

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        'w-full rounded-xl border p-4 text-left transition-all',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky',
        theme.card,
        isSelected ? cn('shadow-md ring-2', theme.cardSelected) : cn(theme.cardIdle, 'opacity-85 hover:opacity-100 hover:shadow-sm'),
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl" aria-hidden="true">{theme.icon}</span>
          <div>
            <h3 className="text-xl leading-tight">{theme.title}</h3>
            <p className="mt-0.5 text-xs text-ink/60">{theme.tagline}</p>
          </div>
        </div>
        <ApprovalBadge status={option.status} />
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-ink/60">
        {option.days.length} days · {activityCount} activities
        {hasDraft && (
          <span className="inline-flex items-center gap-1 font-semibold text-navy">
            <span className="h-2 w-2 rounded-full bg-flame" aria-hidden="true" /> Unsaved
          </span>
        )}
      </p>
    </button>
  )
}
