import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  padding?: 'none' | 'sm' | 'md' | 'lg'
  variant?: 'default' | 'outlined' | 'highlighted'
  title?: ReactNode
}

const paddingStyles = { none: '', sm: 'p-3', md: 'p-5', lg: 'p-7' }

const variantStyles = {
  default: 'bg-white border border-navy/10 shadow-sm',
  outlined: 'bg-cream border-2 border-sage',
  highlighted: 'bg-mint border border-sage/40 shadow-sm',
}

export default function Card({
  padding = 'md',
  variant = 'default',
  title,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn('rounded-xl', paddingStyles[padding], variantStyles[variant], className)}
      {...props}
    >
      {title && <h3 className="mb-2 text-2xl leading-tight">{title}</h3>}
      {children}
    </div>
  )
}