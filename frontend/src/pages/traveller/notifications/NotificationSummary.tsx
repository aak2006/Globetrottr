import { Card } from '../../../components/ui'
import type { TravellerNotification } from '../../../types/notifications'

interface NotificationSummaryProps {
  notifications: TravellerNotification[]
}

export default function NotificationSummary({ notifications }: NotificationSummaryProps) {
  const active = notifications.filter((n) => !n.is_dismissed)
  const totalCount = active.length
  const unreadCount = active.filter((n) => !n.is_read).length
  const importantOrUrgentCount = active.filter(
    (n) => n.priority === 'important' || n.priority === 'urgent',
  ).length
  const pinnedCount = active.filter((n) => n.is_pinned).length

  const cards = [
    {
      label: 'Total Notifications',
      value: totalCount,
      hint: 'Active trip updates',
      valueClass: 'text-navy',
    },
    {
      label: 'Unread Notifications',
      value: unreadCount,
      hint: unreadCount > 0 ? 'Requires your attention' : 'All caught up',
      valueClass: unreadCount > 0 ? 'text-flame' : 'text-sage',
    },
    {
      label: 'Important Alerts',
      value: importantOrUrgentCount,
      hint: 'Important & urgent notices',
      valueClass: importantOrUrgentCount > 0 ? 'text-navy' : 'text-ink/60',
    },
    {
      label: 'Pinned Announcements',
      value: pinnedCount,
      hint: 'Key coordinator notices',
      valueClass: 'text-sage',
    },
  ]

  return (
    <section
      aria-label="Notification summary"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {cards.map((card) => (
        <Card key={card.label} padding="md">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">{card.label}</p>
          <p className={`mt-2 font-display text-4xl font-bold ${card.valueClass}`}>{card.value}</p>
          <p className="mt-1 text-xs text-ink/60">{card.hint}</p>
        </Card>
      ))}
    </section>
  )
}
