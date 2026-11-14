import { ApprovalBadge } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import type { ItineraryOptionSummary } from '../../../types/approval'
import { themeFor } from './styleTheme'

interface OptionCardProps {
  option: ItineraryOptionSummary
  isSelected: boolean
  onSelect: () => void
}

/** Compact, tab-like selector for one generated option. Colours come from the shared style theme. */
export default function OptionCard({ option, isSelected, onSelect }: OptionCardProps) {
  const theme = themeFor(option.style)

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
      <p className="mt-3 text-xs text-ink/60">
        {option.total_days} days · {option.total_activities} activities
      </p>
    </button>
  )
}
