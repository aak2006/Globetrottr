import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type BadgeVariant =
  | 'default' | 'success' | 'warning' | 'danger' | 'info' | 'navy' | 'outline' | 'plain'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

const badgeStyles: Record<BadgeVariant, string> = {
  default: 'bg-stone-100 text-stone-700 border-stone-200',
  success: 'bg-sage text-cream border-sage',
  warning: 'bg-sun text-navy border-sun-dark',
  danger: 'bg-flame/10 text-flame-dark border-flame/40',
  info: 'bg-sky/10 text-navy border-sky/40',
  navy: 'bg-navy text-cream border-navy',
  outline: 'bg-transparent text-navy border-navy/40 border-dashed',
  // no colours: use with className so overrides never fight a default
  plain: '',
}

export default function Badge({ variant = 'default', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium tracking-wide',
        badgeStyles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
