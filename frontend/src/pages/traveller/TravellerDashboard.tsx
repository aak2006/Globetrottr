import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner, Button, Card, ItineraryBadge, Spinner, buttonStyles } from '../../components/ui'
import ReunionAlert from '../../components/ReunionAlert'
import { ApiClientError } from '../../lib/api'
import { useAuth } from '../../lib/authContext'
import { readOfflinePack } from '../../lib/offlinePack'
import { getActiveTravellerId, getActiveTripId } from '../../lib/travellerSession'
import { preferenceQuizService } from '../../services/preferenceQuizService'
import {
  travellerDashboardService,
  type DashboardTripInfo,
  type TravellerDashboardResponse,
} from '../../services/travellerDashboardService'
import type { ComfortSettings } from '../../types/preferenceQuiz'

interface Tile {
  to: string
  icon: string
  title: string
  status?: string
}

function formatTripSubtitle(trip: DashboardTripInfo | null): string {
  if (!trip) return 'No active trip assigned to your account'
  if (trip.status === 'active' && trip.current_day != null) {
    return `Day ${trip.current_day} of ${trip.total_days} in ${trip.destination}`
  }
  if (trip.status === 'upcoming' && trip.start_date) {
    return `Upcoming trip · Starts ${trip.start_date} (${trip.total_days} days in ${trip.destination})`
  }
  if (trip.status === 'completed') {
    return `Completed trip · ${trip.total_days} days in ${trip.destination}`
  }
  return trip.total_days > 0
    ? `${trip.total_days}-day trip in ${trip.destination} (dates not scheduled)`
    : `Trip in ${trip.destination}`
}

/** Traveller home: the trip at a glance, and one place that links every traveller page. */
export default function TravellerDashboard() {
  const { user } = useAuth()
  const travellerId = getActiveTravellerId(user)
  const activeTripId = getActiveTripId()

  const [dashboard, setDashboard] = useState<TravellerDashboardResponse | null>(null)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState<{
    message: string
    isAuthError: boolean
  } | null>(null)
  const [comfortState, setComfortState] = useState<{
    travellerId: string
    settings: ComfortSettings
  } | null>(null)
  const offlineReady = Boolean(readOfflinePack())

  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true)
    setDashboardError(null)
    try {
      const data = await travellerDashboardService.getDashboard(travellerId, activeTripId)
      setDashboard(data)
    } catch (err) {
      setDashboard(null)
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setDashboardError({
          message: err.message || 'Your session has expired or is unauthorized. Please sign in again.',
          isAuthError: true,
        })
      } else {
        setDashboardError({
          message:
            err instanceof Error
              ? err.message
              : 'Unable to load your dashboard right now. Please try again.',
          isAuthError: false,
        })
      }
    } finally {
      setDashboardLoading(false)
    }
  }, [travellerId, activeTripId])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDashboard()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadDashboard])

  useEffect(() => {
    let active = true
    preferenceQuizService
      .getComfortSettings()
      .then((comfortSettings) => {
        if (active) setComfortState({ travellerId, settings: comfortSettings })
      })
      .catch(() => {
        if (active) setComfortState(null)
      })
    return () => {
      active = false
    }
  }, [travellerId])

  const activeDashboard = dashboard?.traveller.traveller_id === travellerId ? dashboard : null
  const comfort = comfortState?.travellerId === travellerId ? comfortState.settings : null
  const displayName = (activeDashboard?.traveller.name || user?.name || '').trim()
  const firstName = displayName ? displayName.split(/\s+/)[0] : ''
  const activeTrip = activeDashboard?.active_trip ?? null
  const recommendation = activeDashboard?.recommendation ?? null
  const tools = activeDashboard?.tools_summary

  const tiles: Tile[] = [
    {
      to: '/traveller/timeline',
      icon: '🕒',
      title: 'Journey timeline',
      status: activeTrip
        ? `${activeTrip.total_days}-day schedule`
        : 'View itinerary timeline',
    },
    {
      to: '/traveller/updates',
      icon: '📣',
      title: 'Group updates',
      status:
        tools != null
          ? tools.unread_notifications_count > 0
            ? `${tools.unread_notifications_count} unread update${tools.unread_notifications_count === 1 ? '' : 's'}`
            : 'All caught up'
          : 'Messages from coordinators',
    },
    {
      to: '/traveller/route-map',
      icon: '🗺️',
      title: 'Route map',
      status:
        tools && tools.total_stops_count > 0
          ? `${tools.total_stops_count} itinerary stop${tools.total_stops_count === 1 ? '' : 's'}`
          : 'Stops and meeting points',
    },
    {
      to: '/traveller/motion-sickness',
      icon: '🚗',
      title: 'Motion sickness mode',
      status: comfort
        ? `Alerts ${comfort.motion_alerts_enabled ? 'on' : 'off'} · ${comfort.preferred_seat} seat`
        : undefined,
    },
    {
      to: '/traveller/offline',
      icon: '📶',
      title: 'Offline travel',
      status: offlineReady ? '✓ Saved on this phone' : 'Not saved yet',
    },
    {
      to: '/profile',
      icon: '👤',
      title: 'My profile',
      status: activeDashboard?.traveller.email || user?.email || 'Account and preferences',
    },
  ]

  return (
    <div className="space-y-8">
      {/* Header: same pattern as the company dashboard */}
      <header>
        <p className="text-sm font-medium text-sage">
          {dashboardLoading
            ? 'Loading trip details…'
            : activeTrip
              ? activeTrip.title
              : dashboardError
                ? 'Trip details unavailable'
                : 'No active trip'}
        </p>
        <h1 className="text-4xl">Hi{firstName ? `, ${firstName}` : ', Traveller'}</h1>
        <p className="mt-1 text-sm text-ink/70">
          {dashboardLoading
            ? 'Checking your itinerary progress…'
            : dashboardError
              ? 'Unable to load trip progress right now.'
              : formatTripSubtitle(activeTrip)}
        </p>
      </header>

      {dashboardError && (
        <AlertBanner
          variant={dashboardError.isAuthError ? 'error' : 'warning'}
          title={dashboardError.isAuthError ? 'Authentication Required' : 'Dashboard Service Unavailable'}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{dashboardError.message}</span>
            {!dashboardError.isAuthError && (
              <Button type="button" size="sm" variant="outline" onClick={() => void loadDashboard()}>
                Retry
              </Button>
            )}
          </div>
        </AlertBanner>
      )}

      {/* Next regrouping card (dynamic from backend or clean empty state) */}
      {!dashboardLoading && !dashboardError && (
        <ReunionAlert regrouping={activeDashboard?.regrouping ?? null} />
      )}

      {/* Plan: quiz first, then the backend-computed match */}
      <section aria-label="Your itinerary">
        {dashboardLoading ? (
          <Card className="flex justify-center py-8">
            <Spinner size="sm" />
          </Card>
        ) : dashboardError ? (
          <Card variant="outlined" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl">Itinerary match unavailable</h2>
              <p className="mt-1 text-sm text-ink/70">
                We couldn&apos;t load your recommendation right now. You can still browse your trip tools below.
              </p>
            </div>
            <Link to="/traveller/options" className={buttonStyles('outline', 'sm')}>
              View options
            </Link>
          </Card>
        ) : recommendation && !recommendation.has_preferences ? (
          <Card variant="outlined" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl">🧭 Find your kind of trip</h2>
              <p className="mt-1 text-sm text-ink/70">
                A 2-minute quiz, then we match you to Relaxed, Balanced or Adventure.
              </p>
            </div>
            <Link to="/traveller/quiz" className={buttonStyles('primary')}>
              Take the quiz
            </Link>
          </Card>
        ) : recommendation?.recommended_style ? (
          <Card variant="highlighted" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">Your best match</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <h2 className="text-2xl">✨ Your itinerary</h2>
                <ItineraryBadge type={recommendation.recommended_style} />
                {recommendation.match_score != null && (
                  <span className="text-xs font-semibold text-sage-dark">
                    {Math.round(
                      recommendation.match_score <= 1
                        ? recommendation.match_score * 100
                        : recommendation.match_score,
                    )}
                    % match
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-ink/70">Picked from your saved quiz preferences.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/traveller/options" className={buttonStyles('outline', 'sm')}>
                Compare options
              </Link>
              <Link to="/traveller/recommended" className={buttonStyles('primary', 'sm')}>
                See my match →
              </Link>
            </div>
          </Card>
        ) : (
          <Card variant="outlined" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl">📋 Itinerary match pending</h2>
              <p className="mt-1 text-sm text-ink/70">
                {recommendation?.status_message ||
                  'Your personalised itinerary match will appear once your trip options are approved.'}
              </p>
            </div>
            <Link to="/traveller/options" className={buttonStyles('outline', 'sm')}>
              Compare options
            </Link>
          </Card>
        )}
      </section>

      {/* Everything else, one tap away */}
      <section aria-label="Trip tools" className="space-y-4">
        <h2 className="text-2xl">Your trip tools</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tiles.map((t) => (
            <li key={t.to}>
              <Link
                to={t.to}
                className="flex h-full items-center gap-3 rounded-xl border border-navy/10 bg-white p-4 shadow-sm transition-colors hover:border-navy/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-cream text-2xl" aria-hidden="true">
                  {t.icon}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-navy">{t.title}</span>
                  {t.status && <span className="block truncate text-xs text-ink/60">{t.status}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
