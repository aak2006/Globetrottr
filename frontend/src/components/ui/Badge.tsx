
import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type BadgeVariant =
  | 'default'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

const badgeStyles: Record<BadgeVariant, string> = {
  default: 'bg-gray-100 text-gray-700',
  success: 'bg-green-100 text-green-700',
  warning: 'bg-orange-100 text-amber-900',
  danger: 'bg-red-100 text-red-700',
  info: 'bg-brand-100 text-brand-700',
}

export default function Badge({
  variant = 'default',
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-3 py-1 text-xs font-medium',
        badgeStyles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
