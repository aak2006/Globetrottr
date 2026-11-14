import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface EmptyStateProps {
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export default function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'paper-texture',
        'flex flex-col items-center justify-center',
        'rounded-lg border border-mint',
        'bg-cream px-6 py-14 text-center',
        'shadow-sm',
        className,
      )}
    >
      <span className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-sky">
        YOUR NEXT ADVENTURE
      </span>

      <h3 className="text-3xl font-normal text-sage">
        {title}
      </h3>

      {description && (
        <p className="mt-3 max-w-md text-sm leading-relaxed text-ink/70">
          {description}
        </p>
      )}

      {action && (
        <div className="mt-6">
          {action}
        </div>
      )}
    </div>
  )
}