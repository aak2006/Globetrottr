
import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg'
  variant?: 'default' | 'outlined' | 'highlighted'
}

const paddingStyles = {
  none: '',
  sm: 'p-3',
  md: 'p-5',
  lg: 'p-7',
}

const variantStyles = {
  default: 'bg-cream border border-brand-100 shadow-sm',
  outlined: 'bg-cream border border-green-500',
  highlighted: 'bg-accent border border-orange',
}
export default function Card({
  padding = 'md',
  variant = 'default',
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-xl transition-shadow duration-200',
        paddingStyles[padding],
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
