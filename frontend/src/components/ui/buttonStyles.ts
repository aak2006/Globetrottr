export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'dangerSolid'

export type ButtonSize = 'sm' | 'md' | 'lg'

const baseStyles =
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-200 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky focus-visible:ring-offset-2 ' +
  'disabled:pointer-events-none disabled:bg-stone-200 disabled:text-stone-500 disabled:border-stone-200'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-sage text-cream hover:bg-sage-dark',
  secondary: 'bg-sun text-navy hover:bg-sun-dark',
  outline: 'border-2 border-navy bg-transparent text-navy hover:bg-navy hover:text-cream',
  ghost: 'bg-transparent text-sage hover:bg-sage/10',
  // everyday destructive action: outlined, not loud
  danger: 'border-2 border-flame bg-transparent text-flame-dark hover:bg-flame hover:text-white',
  // confirmation modals only
  dangerSolid: 'bg-flame text-white hover:bg-flame-dark',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-base',
  lg: 'px-6 py-3 text-lg',
}

export function buttonStyles(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
) {
  return `${baseStyles} ${variants[variant]} ${sizes[size]}`
}