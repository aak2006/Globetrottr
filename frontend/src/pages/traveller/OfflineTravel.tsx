import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Badge, Button } from '../../components/ui'
import { mockTravellerTrip } from '../../mocks/travellerOptionsMockData'
import { initialSubgroups } from '../../mocks/divergenceMockData'

export default function OfflineTravel() {
  const [synced, setSynced] = useState(true)
  const [storageUsed] = useState('2.4 MB')

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
        <Link to="/" className="hover:text-sage transition-colors">Home</Link>
        <span>/</span>
        <span>Traveller</span>
        <span>/</span>
        <span className="text-sage font-semibold">Offline Travel Mode</span>
      </nav>

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage">
            Zero-Connectivity Resilience • Hill Travel Ready
          </p>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-navy">Offline Travel Hub</h1>
          <p className="mt-1 text-sm text-ink/70">
            Itineraries, emergency numbers, and maps cached directly on your phone for Munnar’s remote trails.
          </p>
        </div>

        <Badge variant={synced ? 'success' : 'warning'} className="self-start sm:self-center text-sm py-1.5 px-3">
          {synced ? '✓ Offline Cache Ready' : 'Sync Needed'}
        </Badge>
      </header>

      {/* Offline Status Card */}
      <div className="rounded-xl border border-sage/40 bg-mint p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xl">📲</span>
            <h2 className="text-xl font-bold text-navy">Offline Pack Installed</h2>
          </div>
          <p className="text-sm text-ink/80 max-w-xl">
            Cached for {mockTravellerTrip.title} ({storageUsed} in device memory). Automatically serves schedules, meeting points, and contact cards when your phone loses network.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => {
            setSynced(true)
            alert('Offline data pack re-synchronized with latest group itinerary.')
          }}
        >
          Re-sync Offline Pack ↺
        </Button>
      </div>

      {/* Offline Modules Grid */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card title="Offline Itinerary Schedule" className="space-y-3">
          <p className="text-xs text-ink/70">
            Day 1 to Day 3 activities, timing breakdowns, and meeting hubs available offline.
          </p>
          <Badge variant="success">Stored locally</Badge>
          <div className="pt-2">
            <Link to="/traveller/options">
              <Button variant="outline" size="sm" className="w-full">
                View Cached Itinerary →
              </Button>
            </Link>
          </div>
        </Card>

        <Card title="Emergency Contact Cards" className="space-y-3">
          <p className="text-xs text-ink/70">
            Direct leader hotlines and coordinator contacts stored in phone storage.
          </p>
          <div className="space-y-1.5 text-xs text-ink/80 pt-1">
            {initialSubgroups.map((g) => (
              <p key={g.subgroup_id} className="truncate">
                <strong>{g.leader.name}:</strong> {g.leader.phone}
              </p>
            ))}
          </div>
        </Card>

        <Card title="Reunion Coordinates" className="space-y-3">
          <p className="text-xs text-ink/70">
            Common rendezvous point: <strong>Hotel Silver Spoons Central Lawn</strong>.
          </p>
          <p className="text-xs text-sage font-semibold">
            GPS Waypoint: 10.0872° N, 77.0608° E
          </p>
          <Badge variant="info">Stored in cache</Badge>
        </Card>
      </div>
    </div>
  )
}
