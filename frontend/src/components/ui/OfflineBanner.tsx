import type { ReactNode } from 'react'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { cn } from '../../lib/cn'

interface OfflineBannerProps {
  action?: ReactNode
  /** Show even when online (for the showcase). */
  forceVisible?: boolean
  /** true = sticks to the top of the screen (use once, in Layout). */
  sticky?: boolean
  className?: string
}

export default function OfflineBanner({
  action,
  forceVisible = false,
  sticky = true,
  className,
}: OfflineBannerProps) {
  const online = useOnlineStatus()
  if (online && !forceVisible) return null

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'w-full bg-flame text-white shadow-lg',
        sticky && 'sticky top-0 z-50',
        className,
      )}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-5">
        <svg
          className="h-12 w-12 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 20h.01" />
          <path d="M3 3l18 18" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="font-display text-3xl leading-none text-white">You're offline</p>
          <p className="mt-1 text-base font-medium">
            Your itinerary, day plan and group contacts are still available. New updates sync when you reconnect.
          </p>
        </div>
        {action}
      </div>
    </div>
  )
}
