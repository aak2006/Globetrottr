import type { CSSProperties } from 'react'
import { cn } from '../../lib/cn'

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
  label?: string
  color1?: string
  color2?: string
}

// The animation is drawn in a 120 x 182 box (see .loader in index.css).
// Each size scales it and reserves exactly that much space, so it never overlaps text.
const LOADER_W = 120
const LOADER_H = 182
const SCALE = { sm: 0.45, md: 0.65, lg: 0.85 } as const

export default function Spinner({
  size = 'md',
  className,
  label = 'Loading',
  color1 = '#FF4B0B',
  color2 = '#124076',
}: SpinnerProps) {
  const scale = SCALE[size]
  const loaderStyle = {
    '--color-1': color1,
    '--color-2': color2,
    transform: `scale(${scale})`,
  } as CSSProperties

  return (
    <span
      role="status"
      aria-label={label}
      className={cn('relative mx-auto inline-block shrink-0 overflow-hidden', className)}
      style={{ width: LOADER_W * scale, height: LOADER_H * scale }}
    >
      <span className="loader" style={loaderStyle} aria-hidden="true" />
    </span>
  )
}
