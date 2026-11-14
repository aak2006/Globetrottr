import type { ItineraryStyle } from '../../../types/approval'

/**
 * One colour family per itinerary style, shared by the option card and the sticky
 * "selected plan" bar so they always match. Day cards stay plain cream (user choice).
 * The bar colour is an opaque mix with cream so scrolled content never shows through.
 * Class strings are written out in full so Tailwind can find them.
 */
export interface StyleTheme {
  title: string
  tagline: string
  icon: string
  card: string
  cardIdle: string
  cardSelected: string
  bar: string
}

export const STYLE_THEME: Record<ItineraryStyle, StyleTheme> = {
  relaxed: {
    title: 'Relaxed',
    tagline: 'Slower pace, more free time',
    icon: '☕',
    card: 'bg-mint/70',
    cardIdle: 'border-sage/30',
    cardSelected: 'border-sage ring-sage/40',
    bar: 'border-sage/40 bg-[color-mix(in_srgb,var(--color-mint)_80%,var(--color-cream))]',
  },
  balanced: {
    title: 'Balanced',
    tagline: 'A bit of everything',
    icon: '⚖️',
    card: 'bg-sun/40',
    cardIdle: 'border-sun-dark/50',
    cardSelected: 'border-sun-dark ring-sun-dark/60',
    bar: 'border-sun-dark/60 bg-[color-mix(in_srgb,var(--color-sun)_45%,var(--color-cream))]',
  },
  adventure: {
    title: 'Adventure',
    tagline: 'Packed and active',
    icon: '🧗',
    card: 'bg-sky/10',
    cardIdle: 'border-sky/30',
    cardSelected: 'border-sky ring-sky/40',
    bar: 'border-sky/40 bg-[color-mix(in_srgb,var(--color-sky)_12%,var(--color-cream))]',
  },
}

export const FALLBACK_THEME: StyleTheme = {
  title: 'Itinerary',
  tagline: 'Generated itinerary',
  icon: '🗺️',
  card: 'bg-cream',
  cardIdle: 'border-navy/20',
  cardSelected: 'border-navy ring-navy/20',
  bar: 'border-navy/20 bg-cream',
}

export function themeFor(style: ItineraryStyle | undefined): StyleTheme {
  return (style && STYLE_THEME[style]) || FALLBACK_THEME
}
