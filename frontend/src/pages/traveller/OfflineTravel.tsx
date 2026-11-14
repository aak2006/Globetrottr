import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Badge, Button, Spinner, buttonStyles } from '../../components/ui'
import { cn } from '../../lib/cn'
import { useDivergenceData } from '../../hooks/useDivergenceData'
import { formatBytes, formatSavedAt, readOfflinePack, syncOfflinePack } from '../../lib/offlinePack'
import type { OfflinePack } from '../../lib/offlinePack'
import { demoCoordinators } from '../../mocks/demoContacts'
import { NETWORK_ALERT_WINDOW_MIN, networkZones } from '../../mocks/networkZonesMockData'
import { mockTravellerTrip } from '../../mocks/travellerOptionsMockData'

export default function OfflineTravel() {
  const [pack, setPack] = useState<OfflinePack | null>(readOfflinePack)
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState(false)
  const { data: live } = useDivergenceData()

  const handleSync = async () => {
    setSyncing(true)
    setSyncError(false)
    try {
      setPack(await syncOfflinePack())
    } catch {
      setSyncError(true)
    } finally {
      setSyncing(false)
    }
  }

  // Prefer what is saved on the phone, so the page shows exactly what works offline
  const reunion = pack?.reunion ?? live?.trip.reunion
  const leaders = pack?.leaders ?? live?.subgroups ?? []
  const coordinators = pack?.coordinators ?? demoCoordinators
  const zonesSoon = networkZones
    .filter((z) => z.eta_minutes <= NETWORK_ALERT_WINDOW_MIN)
    .sort((a, b) => a.eta_minutes - b.eta_minutes)

  return (
    <div className="space-y-6">
      {/* Header: same pattern as the company dashboard */}
      <header>
        <p className="text-sm font-medium text-sage">{pack?.trip.title ?? mockTravellerTrip.title}</p>
        <h1 className="text-4xl">Offline travel</h1>
        <p className="mt-1 text-sm text-ink/70">
          Your plan, contacts and meeting point keep working without signal.
        </p>
      </header>

      {/* Poor-network alert: stretches within the next 30 minutes */}
      {zonesSoon.length > 0 && (
        <section role="alert" className="rounded-xl border-l-4 border-flame bg-flame/10 p-5">
          <h2 className="text-lg text-flame-dark">📶 Low signal ahead</h2>
          <ul className="mt-2 space-y-1 text-sm text-ink">
            {zonesSoon.map((z) => (
              <li key={z.zone_id}>
                <strong>{z.name}</strong> in {z.eta_minutes} min ·{' '}
                {z.signal === 'none' ? 'no signal' : 'weak signal'} for about {z.duration_minutes} min
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-ink/70">
            {pack ? 'Your offline pack is saved, so you are covered.' : 'Save your offline pack now, before you lose signal.'}
          </p>
        </section>
      )}

      {/* Compact pack status */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3',
          pack ? 'border-sage/40 bg-mint' : 'border-sun-dark bg-sun/60',
        )}
      >
        <div className="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
          <Badge variant={pack ? 'success' : 'warning'}>{pack ? '✓ Ready offline' : 'Not saved yet'}</Badge>
          {pack && (
            <span className="text-ink/70">
              Saved {formatSavedAt(pack.saved_at)} · {formatBytes(pack.size_bytes)}
            </span>
          )}
          {syncError && <span className="text-flame-dark">Couldn't save on this device. Try again.</span>}
        </div>
        <Button size="sm" variant={pack ? 'ghost' : 'primary'} loading={syncing} onClick={handleSync}>
          {pack ? 'Sync now ↺' : 'Save for offline'}
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Meeting point */}
        <Card>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">📍 Meeting point</p>
          {reunion ? (
            <>
              <h2 className="mt-2 text-xl">{reunion.reunion_point}</h2>
              <p className="mt-1 text-sm text-ink/70">
                {reunion.scheduled_time} · {reunion.address}
              </p>
              <p className="mt-1 font-mono text-sm text-ink/60">
                {reunion.lat.toFixed(4)}° N, {reunion.lng.toFixed(4)}° E
              </p>
            </>
          ) : (
            <div className="py-4">
              <Spinner size="sm" />
            </div>
          )}
          <Link to="/traveller/options" className={`${buttonStyles('outline', 'sm')} mt-4`}>
            View itinerary →
          </Link>
        </Card>

        {/* Contacts */}
        <Card>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">📞 Group leaders</p>
          <ul className="mt-3 divide-y divide-navy/10">
            {leaders.map((g) => (
              <li key={g.subgroup_id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-navy">{g.leader.name}</p>
                  <p className="truncate text-xs text-ink/60">{g.name}</p>
                </div>
                <a href={`tel:${g.leader.phone}`} className={buttonStyles('primary', 'sm')}>
                  Call
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-center gap-2 border-t border-navy/10 pt-3">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">Coordinators</p>
            <Badge variant="outline" className="text-[10px]">Demo contacts</Badge>
          </div>
          <ul className="mt-1 divide-y divide-navy/10">
            {coordinators.map((c) => (
              <li key={c.phone} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-navy">{c.name}</p>
                  <p className="truncate text-xs text-ink/60">{c.role}</p>
                </div>
                <a href={`tel:${c.phone}`} className={buttonStyles('outline', 'sm')}>
                  Call
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
