import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type AlertVariant = 'success' | 'info' | 'warning' | 'error'

interface AlertBannerProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant
  title?: string
}

const styles: Record<AlertVariant, { box: string; icon: string; path: string }> = {
  success: {
    box: 'border-sage bg-mint text-sage-dark',
    icon: 'text-sage',
    path: 'M5 13l4 4L19 7',
  },
  info: {
    box: 'border-sky bg-white text-navy',
    icon: 'text-sky',
    path: 'M12 8h.01M11 12h1v5h1',
  },
  warning: {
    box: 'border-sun-dark bg-sun/60 text-navy',
    icon: 'text-navy',
    path: 'M12 8v5m0 3h.01',
  },
  error: {
    box: 'border-flame bg-flame/10 text-flame-dark',
    icon: 'text-flame',
    path: 'M6 6l12 12M18 6L6 18',
  },
}

export default function AlertBanner({
  variant = 'info',
  title,
  children,
  className,
  ...props
}: AlertBannerProps) {
  const s = styles[variant]
  const isUrgent = variant === 'error' || variant === 'warning'

  return (
    <div
      role={isUrgent ? 'alert' : 'status'}
      className={cn('flex w-full gap-3 rounded-xl border-l-4 p-4', s.box, className)}
      {...props}
    >
      <svg
        className={cn('mt-0.5 h-6 w-6 shrink-0', s.icon)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <path d={s.path} />
      </svg>
      <div>
        {title && <p className="font-display text-xl leading-tight">{title}</p>}
        <div className="text-sm">{children}</div>
      </div>
    </div>
  )
}