import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, ItineraryBadge, Spinner, buttonStyles } from '../../components/ui'
import ReunionAlert from '../../components/ReunionAlert'
import { useDivergenceData } from '../../hooks/useDivergenceData'
import { useAuth } from '../../lib/authContext'
import { readOfflinePack } from '../../lib/offlinePack'
import { mockTravellerTrip } from '../../mocks/travellerOptionsMockData'
import { preferenceQuizService } from '../../services/preferenceQuizService'
import type { ComfortSettings, TravellerPreferenceSubmission } from '../../types/preferenceQuiz'

interface Tile {
  to: string
  icon: string
  title: string
  status?: string
}

/** Traveller home: the trip at a glance, and one place that links every traveller page. */
export default function TravellerDashboard() {
  const { user } = useAuth()
  const { data: divergence } = useDivergenceData()
  const [quiz, setQuiz] = useState<TravellerPreferenceSubmission | null | undefined>(undefined)
  const [comfort, setComfort] = useState<ComfortSettings | null>(null)
  const offlineReady = Boolean(readOfflinePack())

  useEffect(() => {
    let active = true
    Promise.all([preferenceQuizService.getSavedPreferences(), preferenceQuizService.getComfortSettings()]).then(
      ([saved, comfortSettings]) => {
        if (!active) return
        setQuiz(saved)
        setComfort(comfortSettings)
      },
    )
    return () => {
      active = false
    }
  }, [])

  const firstName = user?.name.split(' ')[0]
  const day = divergence?.trip.current_day

  const tiles: Tile[] = [
    { to: '/traveller/timeline', icon: '🕒', title: 'Journey timeline', status: 'Today’s plan and meet-ups' },
    { to: '/traveller/updates', icon: '📣', title: 'Group updates', status: 'Messages from coordinators' },
    { to: '/traveller/route-map', icon: '🗺️', title: 'Route map', status: 'Stops and meeting point' },
    {
      to: '/traveller/motion-sickness',
      icon: '🚗',
      title: 'Motion sickness mode',
      status: comfort ? `Alerts ${comfort.motion_alerts_enabled ? 'on' : 'off'} · ${comfort.preferred_seat} seat` : undefined,
    },
    {
      to: '/traveller/offline',
      icon: '📶',
      title: 'Offline travel',
      status: offlineReady ? '✓ Saved on this phone' : 'Not saved yet',
    },
    { to: '/profile', icon: '👤', title: 'My profile', status: 'Account and preferences' },
  ]

  return (
    <div className="space-y-8">
      {/* Header: same pattern as the company dashboard */}
      <header>
        <p className="text-sm font-medium text-sage">{divergence?.trip.title ?? mockTravellerTrip.title}</p>
        <h1 className="text-4xl">Hi{firstName ? `, ${firstName}` : ''}</h1>
        <p className="mt-1 text-sm text-ink/70">
          {day ? `Day ${day} of ${mockTravellerTrip.total_days} in ${mockTravellerTrip.destination}` : 'Your trip at a glance'}
        </p>
      </header>

      {divergence && <ReunionAlert trip={divergence.trip} />}

      {/* Plan: quiz first, then the match */}
      <section aria-label="Your itinerary">
        {quiz === undefined ? (
          <Card className="flex justify-center py-8">
            <Spinner size="sm" />
          </Card>
        ) : quiz ? (
          <Card variant="highlighted" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">Your best match</p>
              <div className="mt-2 flex items-center gap-2">
                <h2 className="text-2xl">✨ Your itinerary</h2>
                {quiz.recommended_style && <ItineraryBadge type={quiz.recommended_style} />}
              </div>
              <p className="mt-1 text-sm text-ink/70">Picked from your quiz answers.</p>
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
              <h2 className="text-2xl">🧭 Find your kind of trip</h2>
              <p className="mt-1 text-sm text-ink/70">
                A 2-minute quiz, then we match you to Relaxed, Balanced or Adventure.
              </p>
            </div>
            <Link to="/traveller/quiz" className={buttonStyles('primary')}>
              Take the quiz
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
