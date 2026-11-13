
import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type AlertVariant = 'success' | 'info' | 'warning' | 'error'

interface AlertBannerProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant
  title?: string
}

const alertStyles: Record<AlertVariant, string> = {
  success: 'border-green-500 bg-green-50 text-green-700',
  info: 'border-brand-500 bg-brand-50 text-brand-700',
  warning: 'border-orange-500 bg-orange-50 text-amber-900',
  error: 'border-red-500 bg-red-50 text-red-700',
}

export default function AlertBanner({
  variant = 'info',
  title,
  children,
  className,
  ...props
}: AlertBannerProps) {
  const isUrgent = variant === 'error' || variant === 'warning'

  return (
    <div
      role={isUrgent ? 'alert' : 'status'}
      className={cn(
        'w-full rounded-lg border-l-4 p-4',
        alertStyles[variant],
        className,
      )}
      {...props}
    >
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div className="text-sm">{children}</div>
    </div>
  )
}
