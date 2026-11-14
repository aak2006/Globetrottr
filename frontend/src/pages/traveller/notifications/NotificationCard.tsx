import { Link } from 'react-router-dom'
import { Badge, Button, Card, buttonStyles } from '../../../components/ui'
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  type NotificationPriority,
  type TravellerNotification,
} from '../../../types/notifications'
import {
  CATEGORY_BADGE_VARIANT,
  PRIORITY_BADGE_VARIANT,
  formatNotificationTime,
  getRelatedRoute,
} from './notificationHelpers'

interface NotificationCardProps {
  notification: TravellerNotification
  onOpenDetails: (notification: TravellerNotification) => void
  onMarkAsRead: (notificationId: string) => void
  onDismiss: (notificationId: string) => void
}

const PRIORITY_CARD_ACCENT: Record<NotificationPriority, string> = {
  urgent: 'border-l-4 border-l-flame bg-flame/[0.03]',
  important: 'border-l-4 border-l-sun-dark',
  normal: '',
}

export default function NotificationCard({
  notification,
  onOpenDetails,
  onMarkAsRead,
  onDismiss,
}: NotificationCardProps) {
  const related = getRelatedRoute(notification.related_entity_type)

  return (
    <Card
      padding="md"
      className={`transition-shadow hover:shadow-md ${PRIORITY_CARD_ACCENT[notification.priority]} ${
        !notification.is_read ? 'ring-1 ring-navy/15' : 'opacity-90'
      }`}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {!notification.is_read && (
              <span className="inline-flex items-center gap-1 rounded-full bg-flame/10 px-2 py-0.5 text-[11px] font-semibold text-flame">
                <span className="h-1.5 w-1.5 rounded-full bg-flame" aria-hidden="true" />
                Unread
              </span>
            )}
            <Badge variant={CATEGORY_BADGE_VARIANT[notification.category]}>
              {CATEGORY_LABELS[notification.category]}
            </Badge>
            <Badge variant={PRIORITY_BADGE_VARIANT[notification.priority]}>
              {PRIORITY_LABELS[notification.priority]}
            </Badge>
            {notification.is_pinned && <Badge variant="navy">Pinned</Badge>}
          </div>

          <span className="text-xs text-ink/60">
            {formatNotificationTime(notification.created_at)}
          </span>
        </div>

        <div>
          <button
            type="button"
            onClick={() => onOpenDetails(notification)}
            className="text-left font-display text-lg font-bold text-navy hover:underline"
          >
            {notification.title}
          </button>
          <p className="mt-1 text-sm text-ink/80">{notification.message}</p>
        </div>

        {(notification.sender_name || notification.meeting_point || notification.event_time) && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/65">
            {notification.sender_name && (
              <span>
                From: <strong className="font-semibold text-navy">{notification.sender_name}</strong>
                {notification.sender_role ? ` (${notification.sender_role})` : ''}
              </span>
            )}
            {notification.meeting_point && (
              <span>Meeting point: {notification.meeting_point}</span>
            )}
            {notification.event_time && <span>Time: {notification.event_time}</span>}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => onOpenDetails(notification)}>
              Details
            </Button>
            {!notification.is_read && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onMarkAsRead(notification.notification_id)}
              >
                Mark as read
              </Button>
            )}
            {related && (
              <Link to={related.path} className={buttonStyles('ghost', 'sm')}>
                {related.label} →
              </Link>
            )}
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => onDismiss(notification.notification_id)}
            aria-label={`Dismiss ${notification.title}`}
          >
            Dismiss
          </Button>
        </div>
      </div>
    </Card>
  )
}
