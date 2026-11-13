import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { OfflineBanner, buttonStyles } from '../components/ui'
import { useAuth } from '../lib/authContext'
import { cn } from '../lib/cn'

export default function Layout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isLanding = pathname === '/'
  const home = user?.role === 'company' ? '/company/dashboard' : '/traveller/quiz'

  return (
    <div className="relative flex min-h-screen flex-col bg-cream text-ink">
      <OfflineBanner />
      <header
        className={cn(
          'text-cream',
          isLanding ? 'glass-nav absolute inset-x-0 top-0 z-40' : 'bg-navy',
        )}
      >
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to="/" className="font-display text-2xl font-bold uppercase tracking-tight text-cream">
            Globetrottr
          </Link>
          <div className="flex items-center gap-5 text-sm font-medium">
            {/* Remove the "All pages" link before the demo */}
            <Link to="/dev" className="hover:text-sun">All pages</Link>
            {user ? (
              <>
                <Link to={home} className="hover:text-sun">
                  {user.role === 'company' ? 'Dashboard' : 'My trip'}
                </Link>
                <span className="hidden text-cream/60 sm:inline">{user.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    signOut()
                    navigate('/')
                  }}
                  className={buttonStyles('secondary', 'sm')}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/auth?mode=login" className="hover:text-sun">Log in</Link>
                <Link to="/auth?mode=register&role=traveller" className={buttonStyles('secondary', 'sm')}>
                  Sign up
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>
      {/* The landing page is full-width: each of its sections sets its own container */}
      <main className={cn('flex-1', !isLanding && 'mx-auto w-full max-w-6xl px-4 py-8')}>
        <Outlet />
      </main>
      <footer className="border-t border-navy/10 py-6 text-center text-sm text-ink/60">
        Globetrottr · One group. Multiple personalised journeys. One connected experience.
      </footer>
    </div>
  )
}