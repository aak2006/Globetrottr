import type { CSSProperties } from 'react'
import { cn } from '../../lib/cn'

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
  label?: string
  color1?: string
  color2?: string
}

export default function Spinner({
  size = 'md',
  className,
  label = 'Loading',
  color1 = '#FF4B0B',
  color2 = '#124076',
}: SpinnerProps) {
  const spinnerStyle = {
    '--color-1': color1,
    '--color-2': color2,
  } as CSSProperties

  return (
    <span
      role="status"
      aria-label={label}
      style={spinnerStyle}
      className={cn(
        'loader',
        size === 'sm' && 'scale-75',
        size === 'md' && 'scale-100',
        size === 'lg' && 'scale-125',
        className,
      )}
    />
  )
}
