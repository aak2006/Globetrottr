import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Badge, Button, AlertBanner } from '../../components/ui'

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
    content:
      'All 3 subgroups (Tea Plantation Explorers, Chandy Hiking Crew, and Munnar Café & Spa) must regroup at Hotel Silver Spoons Central Lawn by 12:30 PM sharp for the buffet lunch and briefing.',
    priority: 'urgent',
    location: 'Hotel Silver Spoons Central Lawn',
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

export default function GroupUpdates() {
  const [updates, setUpdates] = useState<GroupUpdate[]>(initialUpdates)
  const [filter, setFilter] = useState<'all' | 'divergence' | 'announcement' | 'schedule' | 'coordinator'>('all')

  const toggleAcknowledge = (id: string) => {
    setUpdates((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, acknowledged: !item.acknowledged } : item
      )
    )
  }

  const filteredUpdates = updates.filter((u) => {
    if (filter === 'all') return true
    return u.category === filter
  })

  const unreadUrgent = updates.filter((u) => u.priority === 'urgent' && !u.acknowledged).length

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
        <Link to="/" className="hover:text-sage transition-colors">Home</Link>
        <span>/</span>
        <span>Traveller</span>
        <span>/</span>
        <span className="text-sage font-semibold">Group Updates</span>
      </nav>

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage">
            Live Field Feed • Munnar Group Getaway
          </p>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-navy">Group Updates & Broadcasts</h1>
          <p className="mt-1 text-sm text-ink/70">
            Real-time notifications, divergence alerts, schedule updates, and coordinator announcements.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link to="/traveller/timeline">
            <Button variant="outline" size="sm">
              Timeline View
            </Button>
          </Link>
          <Link to="/traveller/offline">
            <Button variant="secondary" size="sm">
              Offline Pack 📥
            </Button>
          </Link>
        </div>
      </header>

      {/* Urgent Alert Banner if pending urgent updates */}
      {unreadUrgent > 0 && (
        <AlertBanner variant="warning" title="Action Required: Unacknowledged Urgent Rendezvous">
          You have {unreadUrgent} pending high-priority notice from the lead coordinator. Please review and acknowledge below.
        </AlertBanner>
      )}

      {/* Grid Layout: Feed on Left (2/3), Sidebar on Right (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column: Filter Pills + Updates List */}
        <div className="lg:col-span-2 space-y-4">
          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2 pb-1" role="tablist">
            {(
              [
                { id: 'all', label: 'All Notices' },
                { id: 'divergence', label: 'Divergence Alerts' },
                { id: 'announcement', label: 'Announcements' },
                { id: 'schedule', label: 'Schedule Changes' },
                { id: 'coordinator', label: 'Coordinator Notes' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  filter === tab.id
                    ? 'bg-navy text-white shadow-sm'
                    : 'bg-white text-ink/70 hover:bg-mint/40 border border-navy/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Updates Feed */}
          <div className="space-y-4">
            {filteredUpdates.length === 0 ? (
              <Card className="text-center py-12">
                <p className="text-sm text-ink/60">No updates matching this category.</p>
              </Card>
            ) : (
              filteredUpdates.map((item) => {
                const isUrgent = item.priority === 'urgent'
                const isImportant = item.priority === 'important'

                return (
                  <Card
                    key={item.id}
                    className={`transition-all ${
                      isUrgent
                        ? 'border-l-4 border-l-flame'
                        : isImportant
                        ? 'border-l-4 border-l-sun-dark'
                        : 'border-l-4 border-l-sage'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {isUrgent && <Badge variant="danger">Urgent Alert</Badge>}
                          {isImportant && <Badge variant="warning">Important</Badge>}
                          <Badge variant="navy">
                            {item.category.toUpperCase()}
                          </Badge>
                          <span className="text-xs text-ink/50">{item.timestamp}</span>
                        </div>
                        <h2 className="mt-2 text-lg font-bold text-navy">{item.title}</h2>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleAcknowledge(item.id)}
                        className={`self-start text-xs font-medium px-3 py-1.5 rounded-lg border transition-all ${
                          item.acknowledged
                            ? 'bg-mint/40 text-sage-dark border-sage/30'
                            : 'bg-white text-ink/70 border-navy/20 hover:border-navy hover:text-navy'
                        }`}
                      >
                        {item.acknowledged ? '✓ Acknowledged' : 'Mark as Read'}
                      </button>
                    </div>

                    <p className="mt-3 text-sm text-ink/80 leading-relaxed">{item.content}</p>

                    {item.location && (
                      <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-cream px-3 py-1.5 text-xs font-medium text-navy border border-navy/10">
                        <span>📍 Location:</span>
                        <span className="font-semibold">{item.location}</span>
                      </div>
                    )}

                    <div className="mt-4 pt-3 border-t border-navy/10 flex items-center justify-between text-xs text-ink/60">
                      <div>
                        Posted by <span className="font-semibold text-navy">{item.sender}</span> ({item.senderRole})
                      </div>
                    </div>
                  </Card>
                )
              })
            )}
          </div>
        </div>

        {/* Right Column: Coordinator Contacts & Live Rendezvous Status */}
        <div className="space-y-6">
          {/* Rendezvous Countdown Card */}
          <Card className="bg-gradient-to-br from-mint/40 to-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-sage">Next Regrouping</span>
              <Badge variant="danger">30 mins left</Badge>
            </div>
            <h2 className="mt-2 text-xl font-bold text-navy">12:30 PM Gathering</h2>
            <p className="mt-1 text-xs text-ink/70">
              Hotel Silver Spoons Central Lawn for lunch and afternoon route briefing.
            </p>
            <div className="mt-4 pt-3 border-t border-navy/10 flex items-center justify-between text-xs">
              <span className="text-ink/60">Main Group Status:</span>
              <span className="font-semibold text-sage-dark">Diverged (3 Subgroups)</span>
            </div>
          </Card>

          {/* Coordinators Contact Card */}
          <Card>
            <h2 className="text-base font-bold text-navy">Trip Coordinators</h2>
            <p className="text-xs text-ink/60 mt-0.5">Reach out immediately for assistance or delay reports.</p>

            <div className="mt-4 space-y-3">
              <div className="p-3 rounded-lg bg-cream/70 border border-navy/10 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm text-navy">Vikram Joshi</div>
                  <div className="text-xs text-ink/60">Lead Field Coordinator</div>
                </div>
                <a
                  href="tel:+919876543210"
                  className="px-2.5 py-1 text-xs font-medium text-navy bg-white border border-navy/20 rounded-md hover:bg-mint/30"
                >
                  Call
                </a>
              </div>

              <div className="p-3 rounded-lg bg-cream/70 border border-navy/10 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm text-navy">Sonia Rao</div>
                  <div className="text-xs text-ink/60">Health & Logistics Guide</div>
                </div>
                <a
                  href="tel:+919876543211"
                  className="px-2.5 py-1 text-xs font-medium text-navy bg-white border border-navy/20 rounded-md hover:bg-mint/30"
                >
                  Call
                </a>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-navy/10 text-center">
              <Link
                to="/traveller/offline"
                className="text-xs font-medium text-sky hover:underline"
              >
                Emergency offline protocol & local medical contacts →
              </Link>
            </div>
          </Card>

          {/* Quick Shortcuts */}
          <Card>
            <h2 className="text-base font-bold text-navy">Quick Shortcuts</h2>
            <div className="mt-3 space-y-2">
              <Link
                to="/traveller/route-map"
                className="block p-2 rounded-lg text-xs font-medium text-ink/80 hover:bg-cream hover:text-navy transition-colors border border-transparent hover:border-navy/10"
              >
                🗺️ Route Map & Elevation Waypoints
              </Link>
              <Link
                to="/traveller/motion-sickness"
                className="block p-2 rounded-lg text-xs font-medium text-ink/80 hover:bg-cream hover:text-navy transition-colors border border-transparent hover:border-navy/10"
              >
                🚗 Motion Sickness Advisory & Curvature
              </Link>
              <Link
                to="/traveller/options"
                className="block p-2 rounded-lg text-xs font-medium text-ink/80 hover:bg-cream hover:text-navy transition-colors border border-transparent hover:border-navy/10"
              >
                🎒 Itinerary Options & Subgroup Plans
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
