import type { ItineraryStyle } from '../../../types/approval'

/**
 * One colour family per itinerary style, shared by the option card, the sticky
 * "selected plan" bar and the day cards so they always match the selected option.
 * Bar and day colours are opaque mixes with cream so sticky content never shows through.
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
  day: string
  dayHeader: string
  divider: string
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
    day: 'border-sage/30 bg-[color-mix(in_srgb,var(--color-mint)_30%,var(--color-cream))]',
    dayHeader: 'border-sage/25 bg-[color-mix(in_srgb,var(--color-mint)_60%,var(--color-cream))]',
    divider: 'divide-sage/20',
  },
  balanced: {
    title: 'Balanced',
    tagline: 'A bit of everything',
    icon: '⚖️',
    card: 'bg-sun/40',
    cardIdle: 'border-sun-dark/50',
    cardSelected: 'border-sun-dark ring-sun-dark/60',
    bar: 'border-sun-dark/60 bg-[color-mix(in_srgb,var(--color-sun)_45%,var(--color-cream))]',
    day: 'border-sun-dark/40 bg-[color-mix(in_srgb,var(--color-sun)_15%,var(--color-cream))]',
    dayHeader: 'border-sun-dark/30 bg-[color-mix(in_srgb,var(--color-sun)_35%,var(--color-cream))]',
    divider: 'divide-sun-dark/25',
  },
  adventure: {
    title: 'Adventure',
    tagline: 'Packed and active',
    icon: '🧗',
    card: 'bg-sky/10',
    cardIdle: 'border-sky/30',
    cardSelected: 'border-sky ring-sky/40',
    bar: 'border-sky/40 bg-[color-mix(in_srgb,var(--color-sky)_12%,var(--color-cream))]',
    day: 'border-sky/25 bg-[color-mix(in_srgb,var(--color-sky)_4%,var(--color-cream))]',
    dayHeader: 'border-sky/20 bg-[color-mix(in_srgb,var(--color-sky)_9%,var(--color-cream))]',
    divider: 'divide-sky/20',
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
  day: 'border-navy/15 bg-cream',
  dayHeader: 'border-navy/10 bg-cream',
  divider: 'divide-navy/10',
}

export function themeFor(style: ItineraryStyle | undefined): StyleTheme {
  return (style && STYLE_THEME[style]) || FALLBACK_THEME
}
