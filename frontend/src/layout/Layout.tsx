import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { OfflineBanner } from '../components/ui'
import { useAuth } from '../lib/authContext'
import type { Role } from '../lib/authContext'
import { cn } from '../lib/cn'
import Footer from './Footer'
import Navbar from './Navbar'
import Sidebar from './Sidebar'

// Full-width pages manage their own sections. Everything else sits in a centred container.
const MARKETING = ['/', '/about', '/contact']
// Pages that open with a full-bleed image, which the transparent navbar floats over
const OVERLAY = ['/']

/** Which role's sidebar a page gets, or null for pages without one (marketing, login). */
function sidebarRole(pathname: string, userRole: Role | undefined): Role | null {
  if (pathname.startsWith('/company')) return userRole === 'company' ? 'company' : null
  if (pathname.startsWith('/traveller')) return 'traveller'
  if (pathname === '/profile') return userRole ?? null
  return null
}

export default function Layout() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const marketing = MARKETING.includes(pathname)
  const overlay = OVERLAY.includes(pathname)
  const role = sidebarRole(pathname, user?.role)

  // Mobile drawer: remember the page it was opened on, so it closes by itself on navigation
  const [drawerAt, setDrawerAt] = useState<string | null>(null)
  const drawerOpen = drawerAt === pathname
  const closeDrawer = () => setDrawerAt(null)

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerAt(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      <OfflineBanner />
      <Navbar overlay={overlay} onAppMenu={role ? () => setDrawerAt(pathname) : undefined} />

      {role ? (
        <div className="flex flex-1">
          <Sidebar role={role} open={drawerOpen} onClose={closeDrawer} />
          <main className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-8">
              <Outlet />
            </div>
          </main>
        </div>
      ) : (
        /* On overlay pages, pull the page up under the 72px navbar */
        <main className={cn('flex-1', overlay && '-mt-[72px]', !marketing && 'mx-auto w-full max-w-6xl px-4 py-8')}>
          <Outlet />
        </main>
      )}
      <Footer marketing={marketing} />
    </div>
  )
}
