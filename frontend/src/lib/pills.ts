import { cn } from './cn'

const base =
  'inline-flex items-center justify-center rounded-full px-7 py-3.5 text-sm font-semibold uppercase tracking-wide transition-colors duration-200'

const tones = {
  sun: 'bg-sun text-navy hover:bg-sun-dark',
  white: 'bg-white text-navy hover:bg-sun',
  outlineWhite: 'border border-white/60 text-white hover:bg-white hover:text-navy',
  ink: 'bg-ink text-cream hover:bg-navy',
  navy: 'bg-navy text-white hover:bg-navy-dark',
}

/** Rounded pill buttons for marketing pages. Works on <Link> and <a> as well as <button>. */
export function pill(tone: keyof typeof tones, extra?: string) {
  return cn(base, tones[tone], extra)
}