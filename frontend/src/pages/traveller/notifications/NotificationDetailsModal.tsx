import { Link } from 'react-router-dom'
import { Badge, Button, Modal, buttonStyles } from '../../../components/ui'
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  type TravellerNotification,
} from '../../../types/notifications'
import {
  CATEGORY_BADGE_VARIANT,
  PRIORITY_BADGE_VARIANT,
  formatNotificationTime,
  getRelatedRoute,
} from './notificationHelpers'

interface NotificationDetailsModalProps {
  notification: TravellerNotification | null
  onClose: () => void
  onMarkAsRead: (notificationId: string) => void
  onDismiss: (notificationId: string) => void
}

export default function NotificationDetailsModal({
  notification,
  onClose,
  onMarkAsRead,
  onDismiss,
}: NotificationDetailsModalProps) {
  if (!notification) return null

  const related = getRelatedRoute(notification.related_entity_type)

  return (
    <Modal
      isOpen={!!notification}
      onClose={onClose}
      title="Notification Details"
      className="max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={CATEGORY_BADGE_VARIANT[notification.category]}>
            {CATEGORY_LABELS[notification.category]}
          </Badge>
          <Badge variant={PRIORITY_BADGE_VARIANT[notification.priority]}>
            {PRIORITY_LABELS[notification.priority]}
          </Badge>
          {notification.is_pinned && <Badge variant="navy">Pinned</Badge>}
          <Badge variant={notification.is_read ? 'outline' : 'warning'}>
            {notification.is_read ? 'Read' : 'Unread'}
          </Badge>
        </div>

        <div>
          <h3 className="font-display text-2xl font-bold text-navy">{notification.title}</h3>
          <p className="mt-1 text-xs text-ink/60">
            Received {formatNotificationTime(notification.created_at)}
          </p>
        </div>

        <div className="rounded-xl border border-navy/10 bg-cream/50 p-4 text-sm leading-relaxed text-ink/85">
          {notification.message}
        </div>

        {(notification.sender_name || notification.meeting_point || notification.event_time) && (
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {notification.sender_name && (
              <div className="rounded-lg border border-navy/10 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-sage">Sender</p>
                <p className="mt-1 font-medium text-navy">{notification.sender_name}</p>
                {notification.sender_role && (
                  <p className="text-xs text-ink/60">{notification.sender_role}</p>
                )}
              </div>
            )}
            {(notification.meeting_point || notification.event_time) && (
              <div className="rounded-lg border border-navy/10 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-sage">
                  Schedule & Location
                </p>
                {notification.event_time && (
                  <p className="mt-1 font-medium text-navy">{notification.event_time}</p>
                )}
                {notification.meeting_point && (
                  <p className="text-xs text-ink/75">{notification.meeting_point}</p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-4">
          <div className="flex flex-wrap gap-2">
            {!notification.is_read && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onMarkAsRead(notification.notification_id)}
              >
                Mark as read
              </Button>
            )}
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                onDismiss(notification.notification_id)
                onClose()
              }}
            >
              Dismiss
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {related && (
              <Link to={related.path} className={buttonStyles('outline', 'sm')}>
                {related.label} →
              </Link>
            )}
            <Button size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
