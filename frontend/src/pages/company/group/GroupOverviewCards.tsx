import { Card } from '../../../components/ui'
import type { GroupTraveller, TripGroup } from '../../../types/groupManagement'

interface GroupOverviewCardsProps {
  travellers: GroupTraveller[]
  groups: TripGroup[]
}

export default function GroupOverviewCards({ travellers, groups }: GroupOverviewCardsProps) {
  const totalTravellers = travellers.length
  const confirmedCount = travellers.filter((t) => t.status === 'Confirmed').length
  const pendingCount = travellers.filter((t) => t.status === 'Pending').length
  const cancelledCount = travellers.filter((t) => t.status === 'Cancelled').length

  const totalCapacity = groups.reduce((sum, g) => sum + g.capacity, 0)
  const assignedCount = travellers.filter((t) => t.group_id !== null).length
  const availableSlots = Math.max(0, totalCapacity - assignedCount)

  const cards = [
    {
      label: 'Total Travellers',
      value: totalTravellers,
      hint: cancelledCount > 0 ? `${cancelledCount} cancelled` : 'All registered records',
      valueClass: 'text-navy',
    },
    {
      label: 'Confirmed Travellers',
      value: confirmedCount,
      hint:
        totalTravellers > 0
          ? `${Math.round((confirmedCount / totalTravellers) * 100)}% confirmed`
          : 'No travellers yet',
      valueClass: 'text-sage',
    },
    {
      label: 'Pending Registrations',
      value: pendingCount,
      hint: pendingCount > 0 ? 'Awaiting confirmation' : 'All caught up',
      valueClass: pendingCount > 0 ? 'text-flame-dark' : 'text-navy',
    },
    {
      label: 'Available Slots',
      value: availableSlots,
      hint: `${assignedCount} of ${totalCapacity} group slots assigned`,
      valueClass: availableSlots === 0 ? 'text-flame' : 'text-navy',
    },
  ]

  return (
    <section aria-label="Group overview statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
