import { Link } from 'react-router-dom'
import { Badge, Button, Card, buttonStyles } from '../../../components/ui'
import { CATEGORY_LABELS, PRIORITY_LABELS, type TravellerNotification } from '../../../types/notifications'
import {
  CATEGORY_BADGE_VARIANT,
  PRIORITY_BADGE_VARIANT,
  formatNotificationTime,
  getRelatedRoute,
} from './notificationHelpers'

interface PinnedAnnouncementsProps {
  notifications: TravellerNotification[]
  onOpenDetails: (notification: TravellerNotification) => void
  onMarkAsRead: (notificationId: string) => void
}

export default function PinnedAnnouncements({
  notifications,
  onOpenDetails,
  onMarkAsRead,
}: PinnedAnnouncementsProps) {
  const pinned = notifications.filter((n) => n.is_pinned && !n.is_dismissed)
  if (pinned.length === 0) return null

  return (
    <section aria-label="Pinned announcements" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">Coordinator highlights</p>
          <h2 className="font-display text-2xl font-bold text-navy">Pinned Announcements</h2>
        </div>
        <Badge variant="navy">{pinned.length} pinned</Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {pinned.map((item) => {
          const related = getRelatedRoute(item.related_entity_type)
          return (
            <Card
              key={item.notification_id}
              padding="md"
              variant="highlighted"
              className="flex flex-col justify-between gap-3 border-l-4 border-l-navy"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="navy">Pinned</Badge>
                    <Badge variant={CATEGORY_BADGE_VARIANT[item.category]}>
                      {CATEGORY_LABELS[item.category]}
                    </Badge>
                    <Badge variant={PRIORITY_BADGE_VARIANT[item.priority]}>
                      {PRIORITY_LABELS[item.priority]}
                    </Badge>
                  </div>
                  {!item.is_read && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-flame">
                      <span className="h-2 w-2 rounded-full bg-flame" aria-hidden="true" />
                      Unread
                    </span>
                  )}
                </div>

                <h3 className="font-display text-lg font-bold text-navy">{item.title}</h3>
                <p className="line-clamp-2 text-sm text-ink/80">{item.message}</p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/60">
                  <span>{formatNotificationTime(item.created_at)}</span>
                  {item.meeting_point && <span>Meeting point: {item.meeting_point}</span>}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-3">
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => onOpenDetails(item)}>
                    View Details
                  </Button>
                  {!item.is_read && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMarkAsRead(item.notification_id)}
                    >
                      Mark as read
                    </Button>
                  )}
                </div>
                {related && (
                  <Link to={related.path} className={buttonStyles('secondary', 'sm')}>
                    {related.label} →
                  </Link>
                )}
              </div>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
