import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { buttonStyles } from '../components/ui'
import { useAuth } from '../lib/authContext'
import { cn } from '../lib/cn'

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About us', end: false },
  { to: '/contact', label: 'Contact us', end: false },
]

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn('text-sm font-medium transition-colors', isActive ? 'text-sun' : 'text-white/80 hover:text-white')

/**
 * overlay = the page starts with a full-bleed image, so the bar floats transparent over it
 * and turns solid navy once you scroll. Everywhere else it is always solid navy.
 * onAppMenu = app pages with the role sidebar: slim bar (logo, name, log out) and the
 * menu button opens the sidebar drawer instead of the marketing menu.
 */
export default function Navbar({ overlay, onAppMenu }: { overlay: boolean; onAppMenu?: () => void }) {
  const isApp = Boolean(onAppMenu)
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  // Remember the page the menu was opened on, so it closes by itself when you navigate
  const [openAt, setOpenAt] = useState<string | null>(null)
  const menuOpen = openAt === pathname

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const solid = !overlay || scrolled || menuOpen
  const home = user?.role === 'company' ? '/company/dashboard' : '/traveller/dashboard'
  const homeLabel = user?.role === 'company' ? 'Dashboard' : 'My trip'

  const handleSignOut = () => {
    signOut()
    navigate('/')
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-40 text-white transition-colors duration-300',
        solid ? 'bg-navy shadow-md' : 'bg-transparent',
      )}
    >
      <nav
        aria-label="Main"
        className={cn('mx-auto flex h-[72px] items-center justify-between px-4', isApp ? 'max-w-none lg:px-6' : 'max-w-6xl')}
      >
        <Link to="/" className="text-xl font-extrabold uppercase tracking-tight text-white">
          Globetrottr
        </Link>

        <div className={cn('hidden items-center gap-8', !isApp && 'md:flex')}>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-4 md:flex">
          {user ? (
            <>
              {!isApp && (
                <Link to={home} className="text-sm font-medium text-white/80 hover:text-white">
                  {homeLabel}
                </Link>
              )}
              <Link to="/profile" className="text-sm text-white/60 hover:text-white" title="Your profile">
                {user.name}
              </Link>
              <button type="button" onClick={handleSignOut} className={buttonStyles('secondary', 'sm')}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/auth?mode=login" className="text-sm font-medium text-white/80 hover:text-white">
                Log in
              </Link>
              <Link to="/auth?mode=register&role=traveller" className={buttonStyles('secondary', 'sm')}>
                Sign up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className={cn('-mr-2 rounded-lg p-2 text-white hover:bg-white/10', isApp ? 'lg:hidden' : 'md:hidden')}
          aria-expanded={isApp ? undefined : menuOpen}
          aria-controls={isApp ? undefined : 'mobile-menu'}
          aria-label={isApp ? 'Open menu' : menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => (isApp ? onAppMenu?.() : setOpenAt(menuOpen ? null : pathname))}
        >
          <svg
            className="h-6 w-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </nav>

      {menuOpen && !isApp && (
        <div id="mobile-menu" className="border-t border-white/10 px-4 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) => cn(linkClass({ isActive }), 'rounded-lg px-2 py-3 text-base')}
              >
                {l.label}
              </NavLink>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {user ? (
              <>
                <Link to={home} className={buttonStyles('secondary', 'sm')}>
                  {homeLabel}
                </Link>
                <Link to="/profile" className="text-sm text-white/80 hover:text-white">
                  Profile
                </Link>
                <button type="button" onClick={handleSignOut} className="text-sm text-white/80 hover:text-white">
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/auth?mode=register&role=traveller" className={buttonStyles('secondary', 'sm')}>
                  Sign up
                </Link>
                <Link to="/auth?mode=login" className="text-sm font-medium text-white/80 hover:text-white">
                  Log in
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}