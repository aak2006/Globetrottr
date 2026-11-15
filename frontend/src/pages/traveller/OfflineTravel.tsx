import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner, Badge, Button, Card, EmptyState, Spinner, buttonStyles } from '../../components/ui'
import { useAuth } from '../../lib/authContext'
import { ApiClientError } from '../../lib/api'
import { cn } from '../../lib/cn'
import {
  fetchLatestOfflinePack,
  formatBytes,
  formatSavedAt,
  OfflineStorageError,
  readOfflinePackAsync,
  syncOfflinePack,
} from '../../lib/offlinePack'
import type { OfflinePack, OfflinePackPayload, OfflinePackStatus } from '../../lib/offlinePack'
import { getActiveTravellerId, getActiveTripId } from '../../lib/travellerSession'

const STATUS_BADGE_MAP: Record<
  OfflinePackStatus,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'default' }
> = {
  not_downloaded: { label: 'Not downloaded', variant: 'warning' },
  downloading: { label: 'Downloading…', variant: 'default' },
  ready_offline: { label: '✓ Ready offline', variant: 'success' },
  update_available: { label: 'Update available', variant: 'warning' },
  syncing: { label: 'Syncing…', variant: 'default' },
  sync_failed: { label: 'Sync failed', variant: 'danger' },
}

export default function OfflineTravel() {
  const { user } = useAuth()
  const travellerId = getActiveTravellerId(user)
  const activeTripId = getActiveTripId()

  const [pack, setPack] = useState<OfflinePack | null>(null)
  const [liveData, setLiveData] = useState<OfflinePackPayload | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [status, setStatus] = useState<OfflinePackStatus>('not_downloaded')
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [corruptedCacheNotice, setCorruptedCacheNotice] = useState(false)

  const syncInFlightRef = useRef(false)

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function hydrate() {
      if (!user) {
        if (!cancelled) setInitialLoading(false)
        return
      }

      const { pack: cached, corrupted } = await readOfflinePackAsync(travellerId, activeTripId)
      if (cancelled) return

      if (corrupted) {
        setCorruptedCacheNotice(true)
      }
      if (cached) {
        setPack(cached)
        setStatus('ready_offline')
      } else {
        setPack(null)
        setStatus('not_downloaded')
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setInitialLoading(false)
        return
      }

      try {
        const remote = await fetchLatestOfflinePack(travellerId, activeTripId)
        if (cancelled) return
        setLiveData(remote)
        if (cached) {
          if (remote.version_hash && cached.version_hash && remote.version_hash !== cached.version_hash) {
            setStatus('update_available')
          } else {
            setStatus('ready_offline')
          }
        }
      } catch (err) {
        if (!cancelled && err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
          setErrorMessage('Your session has expired or you are not authorised. Please sign in again.')
        }
      } finally {
        if (!cancelled) setInitialLoading(false)
      }
    }

    void hydrate()
    return () => {
      cancelled = true
    }
  }, [user, travellerId, activeTripId])

  const handleSync = async () => {
    if (syncInFlightRef.current || !user) return
    syncInFlightRef.current = true
    setErrorMessage(null)
    setStatusMessage(null)
    setCorruptedCacheNotice(false)
    setStatus(pack ? 'syncing' : 'downloading')

    try {
      const updated = await syncOfflinePack(travellerId, activeTripId)
      setPack(updated)
      setStatus('ready_offline')
      setStatusMessage('Offline pack synchronised with the latest trip data.')
    } catch (err) {
      setStatus('sync_failed')
      if (err instanceof OfflineStorageError) {
        setErrorMessage(err.message)
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Synchronisation failed. Please try again.',
        )
      }
    } finally {
      syncInFlightRef.current = false
    }
  }

  if (!user) {
    return (
      <EmptyState
        title="Sign in to access Offline Travel"
        description="Your offline itinerary, meeting points, and contacts are scoped to your traveller account."
        action={
          <Link to="/auth?mode=login&role=traveller" className={buttonStyles('primary')}>
            Sign in
          </Link>
        }
      />
    )
  }

  // Prefer locally saved offline pack so what is shown matches what works offline;
  // fall back to live backend data when online and not yet downloaded.
  const trip = pack?.trip ?? liveData?.trip ?? null
  const reunion = pack ? pack.reunion : liveData?.reunion ?? null
  const leaders = pack ? pack.leaders : liveData?.group_leaders ?? []
  const coordinators = pack ? pack.coordinators : liveData?.coordinators ?? []
  const itineraryDays = pack ? pack.itinerary_days : liveData?.itinerary_days ?? []
  const subgroup = pack ? pack.subgroup : liveData?.subgroup ?? null
  const notifications = pack ? pack.notifications : liveData?.notifications ?? []
  const signalCoverage = pack?.signal_coverage ??
    liveData?.signal_coverage ?? {
      available: false,
      message: 'Signal coverage information is currently unavailable.',
    }

  const isSyncBusy = status === 'downloading' || status === 'syncing'
  const badgeInfo = STATUS_BADGE_MAP[status]

  return (
    <div className="space-y-6">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-sage">
            {trip ? `${trip.title} · ${trip.destination}` : 'Traveller Offline Pack'}
          </p>
          {!isOnline && <Badge variant="warning">Offline mode</Badge>}
        </div>
        <h1 className="text-4xl">Offline travel</h1>
        <p className="mt-1 text-sm text-ink/70">
          Your plan, contacts and meeting point keep working without signal.
        </p>
      </header>

      {corruptedCacheNotice && (
        <AlertBanner variant="warning" title="Saved Offline Data Reset">
          The previously cached offline pack on this device was corrupted and has been cleared.
          Download a fresh copy when online.
        </AlertBanner>
      )}

      {/* Low-signal card: never fabricates routes or signal dead zones */}
      <section role="alert" className="rounded-xl border-l-4 border-flame bg-flame/10 p-5">
        <h2 className="text-lg text-flame-dark">📶 Low signal ahead</h2>
        <p className="mt-2 text-sm text-ink">{signalCoverage.message}</p>
        <p className="mt-2 text-sm text-ink/70">
          {pack
            ? 'Your offline pack is saved on this device, so your itinerary, meeting point and contacts remain available without connectivity.'
            : 'Save your offline pack now while connected so your itinerary and contacts remain available if signal drops.'}
        </p>
      </section>

      {/* Offline pack status bar */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3',
          status === 'ready_offline'
            ? 'border-sage/40 bg-mint'
            : status === 'sync_failed'
              ? 'border-flame/40 bg-flame/10'
              : 'border-sun-dark bg-sun/60',
        )}
      >
        <div className="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
          <Badge variant={badgeInfo.variant}>{badgeInfo.label}</Badge>
          {pack && (
            <span className="text-ink/70">
              Saved {formatSavedAt(pack.saved_at)} · {formatBytes(pack.size_bytes)}
              {liveData && !pack ? '' : status === 'ready_offline' ? ' · Stored in IndexedDB' : ''}
            </span>
          )}
          {!pack && !isSyncBusy && !errorMessage && (
            <span className="text-ink/70">Download your trip pack for offline access.</span>
          )}
          {statusMessage && <span className="text-sage-dark font-medium">{statusMessage}</span>}
          {errorMessage && <span className="text-flame-dark font-medium">{errorMessage}</span>}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={pack && status === 'ready_offline' ? 'ghost' : 'primary'}
            loading={isSyncBusy}
            disabled={isSyncBusy || initialLoading}
            onClick={handleSync}
          >
            {status === 'sync_failed'
              ? 'Retry sync ↺'
              : pack
                ? 'Sync now ↺'
                : 'Save for offline'}
          </Button>
        </div>
      </div>

      {initialLoading ? (
        <Card className="flex items-center justify-center py-12">
          <Spinner size="md" />
        </Card>
      ) : !trip ? (
        <EmptyState
          title="No active trip assigned"
          description="Once your travel company assigns you to a trip, you can save its itinerary, meeting points and contacts for offline access."
        />
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2">
            {/* Meeting point */}
            <Card>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">
                📍 Meeting point
              </p>
              {reunion ? (
                <>
                  <h2 className="mt-2 text-xl">{reunion.reunion_point}</h2>
                  <p className="mt-1 text-sm text-ink/70">
                    {reunion.scheduled_time}
                    {reunion.address ? ` · ${reunion.address}` : ''}
                  </p>
                  {reunion.lat != null && reunion.lng != null && (
                    <p className="mt-1 font-mono text-sm text-ink/60">
                      {reunion.lat.toFixed(4)}° N, {reunion.lng.toFixed(4)}° E
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-3 text-sm text-ink/70">
                  No meeting point configured for this trip yet.
                </p>
              )}
              <Link to="/traveller/recommended" className={`${buttonStyles('outline', 'sm')} mt-4`}>
                View itinerary →
              </Link>
            </Card>

            {/* Contacts */}
            <Card>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">
                📞 Group leaders
              </p>
              {leaders.length > 0 ? (
                <ul className="mt-3 divide-y divide-navy/10">
                  {leaders.map((g) => (
                    <li
                      key={`${g.subgroup_id}-${g.name}`}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy">{g.name}</p>
                        <p className="truncate text-xs text-ink/60">{g.subgroup_name}</p>
                      </div>
                      {g.phone ? (
                        <a href={`tel:${g.phone}`} className={buttonStyles('primary', 'sm')}>
                          Call
                        </a>
                      ) : (
                        <span className="text-xs text-ink/50">No number</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-ink/70">No group leaders assigned yet.</p>
              )}

              <div className="mt-4 border-t border-navy/10 pt-3">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">
                  Coordinators
                </p>
              </div>
              {coordinators.length > 0 ? (
                <ul className="mt-1 divide-y divide-navy/10">
                  {coordinators.map((c) => (
                    <li
                      key={`${c.coordinator_id}-${c.name}`}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy">{c.name}</p>
                        <p className="truncate text-xs text-ink/60">{c.role}</p>
                      </div>
                      {c.phone ? (
                        <a href={`tel:${c.phone}`} className={buttonStyles('outline', 'sm')}>
                          Call
                        </a>
                      ) : (
                        <span className="text-xs text-ink/50">No number</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-ink/70">No coordinators assigned yet.</p>
              )}
            </Card>
          </div>

          {/* Offline-ready itinerary, subgroup & trip updates */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">
                  🗓️ Cached itinerary
                </p>
                {subgroup && <Badge variant="outline">Subgroup: {subgroup.name}</Badge>}
              </div>
              {itineraryDays.length > 0 ? (
                <div className="mt-3 space-y-4">
                  {itineraryDays.map((day, dIdx) => (
                    <div key={day.day_number ?? dIdx} className="border-t border-navy/10 pt-3 first:border-t-0 first:pt-0">
                      <p className="text-sm font-semibold text-navy">
                        Day {day.day_number ?? dIdx + 1}: {day.title}
                      </p>
                      {day.activities.length > 0 ? (
                        <ul className="mt-2 space-y-1.5 text-sm text-ink/80">
                          {day.activities.map((act) => (
                            <li key={act.activity_id} className="flex flex-col">
                              <span className="font-medium text-navy">
                                {act.start_time ? `${act.start_time} · ` : ''}
                                {act.name}
                              </span>
                              {act.location_name && (
                                <span className="text-xs text-ink/60">
                                  {act.location_name}
                                  {act.latitude != null && act.longitude != null
                                    ? ` (${act.latitude.toFixed(4)}, ${act.longitude.toFixed(4)})`
                                    : ''}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-xs text-ink/60">No activities scheduled.</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-ink/70">No itinerary days available yet.</p>
              )}
            </Card>

            <Card>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">
                🔔 Trip updates &amp; notifications
              </p>
              {notifications.length > 0 ? (
                <ul className="mt-3 divide-y divide-navy/10">
                  {notifications.map((n) => (
                    <li key={n.notification_id} className="py-2.5 first:pt-0 last:pb-0">
                      <p className="text-sm font-semibold text-navy">{n.title}</p>
                      <p className="mt-0.5 text-xs text-ink/70">{n.message}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-ink/70">No trip notifications saved.</p>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
