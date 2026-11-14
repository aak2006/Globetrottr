import type { BadgeVariant } from '../../../components/ui/Badge'
import type {
  NotificationCategory,
  NotificationPriority,
  RelatedEntityType,
} from '../../../types/notifications'

export const PRIORITY_BADGE_VARIANT: Record<NotificationPriority, BadgeVariant> = {
  normal: 'default',
  important: 'warning',
  urgent: 'danger',
}

export const CATEGORY_BADGE_VARIANT: Record<NotificationCategory, BadgeVariant> = {
  trip_announcement: 'navy',
  itinerary_update: 'info',
  group_update: 'success',
  divergence_alert: 'warning',
  travel_alert: 'danger',
}

export function getRelatedRoute(type?: RelatedEntityType): { path: string; label: string } | null {
  switch (type) {
    case 'itinerary':
    case 'activity':
      return { path: '/traveller/recommended', label: 'View Itinerary' }
    case 'group':
    case 'divergence':
      return { path: '/traveller/timeline', label: 'View Group Timeline' }
    case 'route':
      return { path: '/traveller/route-map', label: 'Open Route Map' }
    case 'offline':
      return { path: '/traveller/offline', label: 'Open Offline Hub' }
    default:
      return null
  }
}

export function formatNotificationTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}
