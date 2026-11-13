import { Link, Outlet } from 'react-router-dom'

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-xl font-bold text-brand-600">Globetrottr</Link>
          <div className="flex items-center gap-5 text-sm font-medium text-slate-600">
            <Link to="/company/dashboard" className="hover:text-brand-600">Company</Link>
            <Link to="/traveller/quiz" className="hover:text-brand-600">Traveller</Link>
            <Link to="/dev" className="hover:text-brand-600">All pages</Link>
            <Link to="/auth" className="rounded-lg bg-brand-600 px-3 py-1.5 text-white hover:bg-brand-700">Log in</Link>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}