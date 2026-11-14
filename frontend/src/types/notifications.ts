export type NotificationCategory =
  | 'trip_announcement'
  | 'itinerary_update'
  | 'group_update'
  | 'divergence_alert'
  | 'travel_alert'

export type NotificationPriority = 'normal' | 'important' | 'urgent'

export type RelatedEntityType =
  | 'itinerary'
  | 'activity'
  | 'group'
  | 'divergence'
  | 'route'
  | 'offline'

export interface TravellerNotification {
  notification_id: string
  trip_id: string
  traveller_id: string
  title: string
  message: string
  category: NotificationCategory
  priority: NotificationPriority
  created_at: string
  is_read: boolean
  is_pinned: boolean
  is_dismissed: boolean
  related_entity_id?: string
  related_entity_type?: RelatedEntityType
  sender_name?: string
  sender_role?: string
  meeting_point?: string
  event_time?: string
}

export interface PendingNotificationAction {
  id: string
  type: 'mark_read' | 'mark_all_read' | 'dismiss'
  notification_id?: string
  queued_at: string
  status: 'pending' | 'failed'
  error?: string
}

export interface NotificationFetchResult {
  notifications: TravellerNotification[]
  lastFetchedAt: string
  fromCache: boolean
  pendingActions: PendingNotificationAction[]
}

export const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  trip_announcement: 'Trip Announcements',
  itinerary_update: 'Itinerary Updates',
  group_update: 'Group Updates',
  divergence_alert: 'Controlled Divergence',
  travel_alert: 'Travel Alerts',
}

export const PRIORITY_LABELS: Record<NotificationPriority, string> = {
  normal: 'Normal',
  important: 'Important',
  urgent: 'Urgent',
}
