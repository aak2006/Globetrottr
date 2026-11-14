import { Outlet, useLocation } from 'react-router-dom'
import { OfflineBanner } from '../components/ui'
import { cn } from '../lib/cn'
import Footer from './Footer'
import Navbar from './Navbar'

// Full-width pages manage their own sections. Everything else sits in a centred container.
const MARKETING = ['/', '/about', '/contact']
// Pages that open with a full-bleed image, which the transparent navbar floats over
const OVERLAY = ['/']

export default function Layout() {
  const { pathname } = useLocation()
  const marketing = MARKETING.includes(pathname)
  const overlay = OVERLAY.includes(pathname)

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      <OfflineBanner />
      <Navbar overlay={overlay} />
      {/* On overlay pages, pull the page up under the 72px navbar */}
      <main className={cn('flex-1', overlay && '-mt-[72px]', !marketing && 'mx-auto w-full max-w-6xl px-4 py-8')}>
        <Outlet />
      </main>
      <Footer marketing={marketing} />
    </div>
  )
}