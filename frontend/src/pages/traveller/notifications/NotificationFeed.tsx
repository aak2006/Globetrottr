import { Button, EmptyState } from '../../../components/ui'
import type { TravellerNotification } from '../../../types/notifications'
import NotificationCard from './NotificationCard'

interface NotificationFeedProps {
  notifications: TravellerNotification[]
  totalActiveCount: number
  hasActiveFilters: boolean
  onClearFilters: () => void
  onOpenDetails: (notification: TravellerNotification) => void
  onMarkAsRead: (notificationId: string) => void
  onDismiss: (notificationId: string) => void
}

export default function NotificationFeed({
  notifications,
  totalActiveCount,
  hasActiveFilters,
  onClearFilters,
  onOpenDetails,
  onMarkAsRead,
  onDismiss,
}: NotificationFeedProps) {
  if (totalActiveCount === 0) {
    return (
      <EmptyState
        title="No notifications yet"
        description="You are all caught up. Announcements, schedule changes, and group alerts will appear here."
      />
    )
  }

  if (notifications.length === 0) {
    return (
      <EmptyState
        title="No matching notifications"
        description="Try clearing your search or adjusting the category, status, or priority filters."
        action={
          hasActiveFilters ? (
            <Button variant="outline" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
      />
    )
  }

  return (
    <div className="space-y-3">
      {notifications.map((notification) => (
        <NotificationCard
          key={notification.notification_id}
          notification={notification}
          onOpenDetails={onOpenDetails}
          onMarkAsRead={onMarkAsRead}
          onDismiss={onDismiss}
        />
      ))}
    </div>
  )
}
