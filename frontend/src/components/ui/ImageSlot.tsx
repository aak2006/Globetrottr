import { useState } from 'react'
import { cn } from '../../lib/cn'

interface ImageSlotProps {
  /** Path to the image, e.g. "/images/hero.jpg" (files live in public/images). Empty = placeholder. */
  src?: string
  /** Describes the image. Used as alt text, and shown inside the placeholder. */
  label: string
  /**
   * Placeholder style (also used if the image fails to load):
   * "light" = dashed box for light backgrounds, "dark" = for dark backgrounds,
   * "ghost" = nothing but a small corner label (for full-bleed backgrounds with their own gradient).
   */
  tone?: 'light' | 'dark' | 'ghost'
  /** Size, shape and position (e.g. "relative aspect-[4/3] rounded-2xl") come from the caller. */
  className?: string
  /** Optional extra classes for the underlying img element (e.g. "object-top" for portraits). */
  imgClassName?: string
  /** Object-fit behavior for the image. Defaults to "cover". */
  fit?: 'cover' | 'contain'
}

export default function ImageSlot({ src, label, tone = 'light', className, imgClassName, fit = 'cover' }: ImageSlotProps) {
  // Remember which src failed, so a broken link shows the placeholder instead of a broken-image icon
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showImage = !!src && failedSrc !== src

  return (
    <div className={cn('overflow-hidden', className)}>
      {showImage ? (
        <img
          src={src}
          alt={label}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src ?? null)}
          className={cn(
            'absolute inset-0 h-full w-full',
            fit === 'contain' ? 'object-contain' : 'object-cover',
            imgClassName,
          )}
        />
      ) : tone === 'ghost' ? (
        <div aria-hidden="true" className="absolute inset-0">
          <span className="absolute bottom-3 right-4 text-[10px] uppercase tracking-widest text-white/40">
            {label}
          </span>
        </div>
      ) : (
        <div
          role="img"
          aria-label={`${label} (placeholder)`}
          className={cn(
            'absolute inset-0 flex items-center justify-center border-2 border-dashed p-3 text-center text-xs font-medium uppercase tracking-wider',
            tone === 'light'
              ? 'border-navy/30 bg-white/70 text-navy/70'
              : 'border-white/30 bg-navy-dark/60 text-white/70',
          )}
        >
          {label}
        </div>
      )}
    </div>
  )
}