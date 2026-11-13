import Badge from './Badge'
import { cn } from '../../lib/cn'

export type ItineraryType = 'relaxed' | 'balanced' | 'adventure'
export type ActivityType = 'fixed' | 'flexible' | 'optional'
export type TripStatus = 'draft' | 'generated' | 'approved' | 'published'

const itineraryStyles: Record<ItineraryType, string> = {
  relaxed: 'bg-mint text-sage-dark border-sage/40',
  balanced: 'bg-sun text-navy border-sun-dark',
  adventure: 'bg-coral/15 text-flame-dark border-coral/50',
}

export function ItineraryBadge({ type }: { type: ItineraryType }) {
  return (
    <Badge variant="plain" className={cn('capitalize', itineraryStyles[type])}>
      {type}
    </Badge>
  )
}

const LockIcon = () => (
  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
)

export function ActivityBadge({ type }: { type: ActivityType }) {
  if (type === 'fixed')
    return <Badge variant="navy"><LockIcon />Fixed</Badge>
  if (type === 'flexible')
    return <Badge variant="plain" className="bg-sage/10 text-sage-dark border-sage/40">Flexible</Badge>
  return <Badge variant="outline">Optional</Badge>
}

const statusStyles: Record<TripStatus, string> = {
  draft: 'bg-stone-100 text-stone-700 border-stone-200',
  generated: 'bg-sky/10 text-navy border-sky/40',
  approved: 'bg-sage text-cream border-sage',
  published: 'bg-navy text-cream border-navy',
}

export function TripStatusBadge({ status }: { status: TripStatus }) {
  return (
    <Badge variant="plain" className={cn('capitalize', statusStyles[status])}>
      {status}
    </Badge>
  )
}
