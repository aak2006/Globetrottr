import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Button, Card, EmptyState, ItineraryBadge, buttonStyles } from '../components/ui'
import { useAuth } from '../lib/authContext'
import { formatSavedAt, readOfflinePack } from '../lib/offlinePack'
import { preferenceQuizService } from '../services/preferenceQuizService'
import type { ComfortSettings, TravellerPreferenceSubmission } from '../types/preferenceQuiz'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <dt className="text-sm text-ink/60">{label}</dt>
      <dd className="text-sm font-medium text-navy">{children}</dd>
    </div>
  )
}

/** Account overview for both roles. Read-only: account editing arrives with real sign-in. */
export default function Profile() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [quiz, setQuiz] = useState<TravellerPreferenceSubmission | null>(null)
  const [comfort, setComfort] = useState<ComfortSettings | null>(null)
  const isTraveller = user?.role === 'traveller'
  const pack = isTraveller ? readOfflinePack() : null

  useEffect(() => {
    if (!isTraveller) return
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
  }, [isTraveller])

  if (!user) {
    return (
      <EmptyState
        title="You're not logged in"
        description="Log in to see your trips, preferences and settings."
        action={
          <Link to="/auth?mode=login" className={buttonStyles('primary')}>
            Log in
          </Link>
        }
      />
    )
  }

  const handleSignOut = () => {
    signOut()
    navigate('/')
  }

  const home = isTraveller ? '/traveller/dashboard' : '/company/dashboard'

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Header: same pattern as the company dashboard */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span
            className="flex h-16 w-16 items-center justify-center rounded-full bg-navy text-2xl font-bold text-cream"
            aria-hidden="true"
          >
            {user.name.charAt(0).toUpperCase()}
          </span>
          <div>
            <p className="text-sm font-medium text-sage">{isTraveller ? 'Traveller' : user.companyName ?? 'Travel company'}</p>
            <h1 className="text-4xl">{user.name}</h1>
          </div>
        </div>
        <Link to={home} className={buttonStyles('outline', 'sm')}>
          ← {isTraveller ? 'My trip' : 'Dashboard'}
        </Link>
      </header>

      <Card>
        <h2 className="text-xl">👤 Account</h2>
        <dl className="mt-2 divide-y divide-navy/10">
          <Row label="Name">{user.name}</Row>
          <Row label="Email">{user.email}</Row>
          <Row label="Account type">
            <Badge variant="navy" className="capitalize">{user.role}</Badge>
          </Row>
          {user.companyName && <Row label="Company">{user.companyName}</Row>}
        </dl>
      </Card>

      {isTraveller ? (
        <>
          <Card>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl">🧭 Travel style</h2>
              <Link to="/traveller/quiz" className="text-sm font-medium text-sky hover:underline">
                {quiz ? 'Retake quiz' : 'Take quiz'}
              </Link>
            </div>
            <dl className="mt-2 divide-y divide-navy/10">
              <Row label="Best match">
                {quiz?.recommended_style ? <ItineraryBadge type={quiz.recommended_style} /> : 'Quiz not taken yet'}
              </Row>
              {quiz && (
                <Row label="Quiz taken">{formatSavedAt(quiz.submitted_at)}</Row>
              )}
            </dl>
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl">🚗 Comfort</h2>
              <Link to="/traveller/motion-sickness" className="text-sm font-medium text-sky hover:underline">
                Change
              </Link>
            </div>
            <dl className="mt-2 divide-y divide-navy/10">
              <Row label="Winding-road alerts">{comfort ? (comfort.motion_alerts_enabled ? 'On' : 'Off') : '…'}</Row>
              <Row label="Preferred seat">
                <span className="capitalize">{comfort?.preferred_seat ?? '…'}</span>
              </Row>
            </dl>
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl">📶 Offline</h2>
              <Link to="/traveller/offline" className="text-sm font-medium text-sky hover:underline">
                Manage
              </Link>
            </div>
            <dl className="mt-2 divide-y divide-navy/10">
              <Row label="Offline pack">
                {pack ? `✓ Saved ${formatSavedAt(pack.saved_at)}` : 'Not saved on this phone'}
              </Row>
            </dl>
          </Card>
        </>
      ) : (
        <Card>
          <h2 className="text-xl">🏢 Workspace</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/company/dashboard" className={buttonStyles('primary', 'sm')}>
              Your trips
            </Link>
            <Link to="/company/trips/new" className={buttonStyles('outline', 'sm')}>
              + Create trip
            </Link>
          </div>
        </Card>
      )}

      <div className="flex justify-end">
        <Button variant="danger" size="sm" onClick={handleSignOut}>
          Log out
        </Button>
      </div>
    </div>
  )
}
