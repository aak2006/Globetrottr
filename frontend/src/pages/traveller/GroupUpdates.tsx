import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Badge, Button, buttonStyles } from '../../components/ui'
import ReunionAlert from '../../components/ReunionAlert'
import { useDivergenceData } from '../../hooks/useDivergenceData'
import { demoCoordinators } from '../../mocks/demoContacts'
import { cn } from '../../lib/cn'
import type { ControlledDivergenceTrip, DivergenceSubgroup } from '../../types/divergence'

interface GroupUpdate {
  id: string
  title: string
  category: 'announcement' | 'divergence' | 'schedule' | 'coordinator'
  sender: string
  senderRole: string
  timestamp: string
  content: string
  priority: 'normal' | 'important' | 'urgent'
  location?: string
  acknowledged?: boolean
}

const initialUpdates: GroupUpdate[] = [
  {
    id: 'upd-1',
    title: 'Controlled Divergence Rendezvous Reminder',
    category: 'divergence',
    sender: 'Vikram Joshi',
    senderRole: 'Lead Coordinator',
    timestamp: '11:45 AM (15 mins ago)',
    // Filled in from the shared divergence data, see withReunionDetails()
    content: 'Loading the regrouping details…',
    priority: 'urgent',
    acknowledged: false,
  },
  {
    id: 'upd-2',
    title: 'Ghat Road Curvature Warning for Afternoon Transfer',
    category: 'announcement',
    sender: 'Sonia Rao',
    senderRole: 'Comfort & Logistics Guide',
    timestamp: '10:30 AM',
    content:
      'Our afternoon transit to Top Station involves 34 hairpin bends over 18 km. If you are prone to motion sickness, please take motion sickness medication 30 mins before 2:00 PM departure and notify us to reserve front-row bus seats.',
    priority: 'important',
    acknowledged: true,
  },
  {
    id: 'upd-3',
    title: 'Rain Gear Recommended for Eravikulam National Park',
    category: 'coordinator',
    sender: 'Vikram Joshi',
    senderRole: 'Lead Coordinator',
    timestamp: '08:15 AM',
    content:
      'Light afternoon showers are expected above 1,800m elevation. Rain poncho and non-slip hiking boots are highly advised.',
    priority: 'normal',
    acknowledged: true,
  },
  {
    id: 'upd-4',
    title: 'Evening Cultural Kathakali Showcase Timing Confirmed',
    category: 'schedule',
    sender: 'Pooja Nair',
    senderRole: 'Local Host',
    timestamp: 'Yesterday at 9:00 PM',
    content:
      'The optional Kathakali & Martial Arts demonstration starts promptly at 6:30 PM at Punarjani Traditional Village. Reserved seats for all Globetrottr participants.',
    priority: 'normal',
    acknowledged: true,
  },
]

/** The reunion reminder is written from the same data the coordinator dashboard uses. */
function withReunionDetails(
  update: GroupUpdate,
  trip?: ControlledDivergenceTrip,
  subgroups?: DivergenceSubgroup[],
): GroupUpdate {
  if (update.category !== 'divergence' || !trip) return update
  const names = subgroups?.map((g) => g.name).join(', ')
  return {
    ...update,
    location: trip.reunion.reunion_point,
    content: `All ${subgroups?.length ?? ''} subgroups${names ? ` (${names})` : ''} must regroup at ${trip.reunion.reunion_point} by ${trip.reunion.scheduled_time} sharp, followed by ${trip.reunion.next_fixed_activity}.`,
  }
}

type Filter = 'all' | 'unread'

export default function GroupUpdates() {
  const [updates, setUpdates] = useState<GroupUpdate[]>(initialUpdates)
  const [filter, setFilter] = useState<Filter>('all')
  const { data: divergence } = useDivergenceData()

  const toggleAcknowledge = (id: string) => {
    setUpdates((prev) =>
      prev.map((item) => (item.id === id ? { ...item, acknowledged: !item.acknowledged } : item)),
    )
  }

  const unreadCount = updates.filter((u) => !u.acknowledged).length
  const visible = (filter === 'unread' ? updates.filter((u) => !u.acknowledged) : updates).map((u) =>
    withReunionDetails(u, divergence?.trip, divergence?.subgroups),
  )

  return (
    <div className="space-y-8">
      {/* Header: same pattern as the company dashboard */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-sage">{divergence?.trip.title ?? 'Your trip'}</p>
          <h1 className="text-4xl">Group updates</h1>
          <p className="mt-1 text-sm text-ink/70">Messages from your coordinators, newest first.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/traveller/timeline" className={buttonStyles('outline', 'sm')}>
            Timeline
          </Link>
          <Link to="/traveller/offline" className={buttonStyles('secondary', 'sm')}>
            Offline pack
          </Link>
        </div>
      </header>

      {/* Next regrouping: the one thing a traveller must not miss */}
      {divergence && <ReunionAlert trip={divergence.trip} />}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Feed */}
        <section aria-label="Updates" className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter updates">
            {(
              [
                { value: 'all', label: 'All' },
                { value: 'unread', label: `Unread${unreadCount ? ` (${unreadCount})` : ''}` },
              ] as const
            ).map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                  filter === f.value
                    ? 'border-navy bg-navy text-cream'
                    : 'border-navy/20 bg-white text-navy hover:border-navy/50',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <p className="rounded-lg border border-navy/10 bg-white p-6 text-center text-sm text-ink/70">
              You're all caught up.
            </p>
          ) : (
            visible.map((item) => {
              const isUrgent = item.priority === 'urgent'
              const isImportant = item.priority === 'important'

              return (
                <Card
                  key={item.id}
                  className={cn(
                    'border-l-4',
                    isUrgent ? 'border-l-flame' : isImportant ? 'border-l-sun-dark' : 'border-l-sage',
                    item.acknowledged && 'opacity-80',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {isUrgent && <Badge variant="danger">Urgent</Badge>}
                    {isImportant && <Badge variant="warning">Important</Badge>}
                    <span className="text-xs text-ink/60">
                      {item.sender} · {item.timestamp}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg">{item.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-ink/80">{item.content}</p>

                  <div className="mt-4 flex justify-end">
                    <Button
                      size="sm"
                      variant={item.acknowledged ? 'ghost' : 'outline'}
                      onClick={() => toggleAcknowledge(item.id)}
                    >
                      {item.acknowledged ? '✓ Read' : 'Mark as read'}
                    </Button>
                  </div>
                </Card>
              )
            })
          )}
        </section>

        {/* Coordinators */}
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg">Need help?</h2>
            <Badge variant="outline" className="text-[10px]">Demo contacts</Badge>
          </div>
          <p className="mt-0.5 text-xs text-ink/60">Call a coordinator for delays or emergencies.</p>

          <ul className="mt-4 space-y-3">
            {demoCoordinators.map((c) => (
              <li
                key={c.phone}
                className="flex items-center justify-between rounded-lg border border-navy/10 bg-cream p-3"
              >
                <div>
                  <p className="text-sm font-semibold text-navy">{c.name}</p>
                  <p className="text-xs text-ink/60">{c.role}</p>
                </div>
                <a href={`tel:${c.phone}`} className={buttonStyles('primary', 'sm')}>
                  Call
                </a>
              </li>
            ))}
          </ul>

          <Link
            to="/traveller/offline"
            className="mt-4 block text-center text-xs font-medium text-sky hover:underline"
          >
            Offline emergency contacts →
          </Link>
        </Card>
      </div>
    </div>
  )
}
