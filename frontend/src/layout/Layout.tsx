import { Link, Outlet } from 'react-router-dom'
import { OfflineBanner } from '../components/ui'

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      <OfflineBanner />
      <header className="bg-navy text-cream">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to="/" className="font-display text-3xl text-cream">Globetrottr</Link>
          <div className="flex items-center gap-6 text-sm font-medium">
            <Link to="/company/dashboard" className="hover:text-sun">Company</Link>
            <Link to="/traveller/quiz" className="hover:text-sun">Traveller</Link>
            <Link to="/dev" className="hover:text-sun">All pages</Link>
            <Link to="/auth" className="rounded-lg bg-sun px-3 py-1.5 text-navy hover:bg-sun-dark">Log in</Link>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
