import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import type { Role } from '../lib/authContext'
import { cn } from '../lib/cn'
import { useCurrentTrip } from '../hooks/useCurrentTrip'
import { preferenceQuizService } from '../services/preferenceQuizService'

interface Item {
  to: string
  label: string
  icon: string
  /** Extra paths that should also mark this item active */
  alsoActive?: string[]
  end?: boolean
}

const itemClass = (active: boolean) =>
  cn(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky',
    active ? 'bg-navy text-cream' : 'text-navy hover:bg-mint/60',
  )

function SideLink({ item, onNavigate }: { item: Item; onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const extraActive = item.alsoActive?.some((p) => pathname.startsWith(p)) ?? false
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) => itemClass(isActive || extraActive)}
    >
      <span aria-hidden="true" className="w-5 text-center">{item.icon}</span>
      {item.label}
    </NavLink>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-[0.15em] text-sage">{children}</p>
}

function CompanyNav({ onNavigate }: { onNavigate?: () => void }) {
  const { tripId, title } = useCurrentTrip()
  const base = tripId ? `/company/trips/${encodeURIComponent(tripId)}` : null

  return (
    <>
      <SideLink item={{ to: '/company/dashboard', label: 'Dashboard', icon: '🏠' }} onNavigate={onNavigate} />
      <SideLink item={{ to: '/company/trips/new', label: 'Create trip', icon: '➕' }} onNavigate={onNavigate} />

      {base && (
        <>
          <SectionLabel>Current trip</SectionLabel>
          {title && <p className="truncate px-3 pb-2 text-xs text-ink/60" title={title}>{title}</p>}
          <SideLink item={{ to: `${base}/planner`, label: 'AI itinerary planner', icon: '✨' }} onNavigate={onNavigate} />
          <SideLink item={{ to: `${base}/group`, label: 'Group management', icon: '👥' }} onNavigate={onNavigate} />
          <SideLink item={{ to: `${base}/divergence`, label: 'Live divergence', icon: '📍' }} onNavigate={onNavigate} />
        </>
      )}
    </>
  )
}

function TravellerNav({ onNavigate }: { onNavigate?: () => void }) {
  // "My itinerary" opens the quiz until it's taken, then the traveller's match
  const [quizTaken, setQuizTaken] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => {
    let active = true
    preferenceQuizService.getSavedPreferences().then((s) => {
      if (active) setQuizTaken(Boolean(s))
    })
    return () => {
      active = false
    }
  }, [pathname])

  const items: Item[] = [
    { to: '/traveller/dashboard', label: 'Dashboard', icon: '🏠' },
    {
      to: quizTaken ? '/traveller/recommended' : '/traveller/quiz',
      label: 'My itinerary',
      icon: '🧭',
      alsoActive: ['/traveller/quiz', '/traveller/recommended', '/traveller/options'],
    },
    { to: '/traveller/timeline', label: 'Journey timeline', icon: '🕒' },
    { to: '/traveller/route-map', label: 'Route map', icon: '🗺️' },
    { to: '/traveller/updates', label: 'Group updates', icon: '📣' },
    { to: '/traveller/motion-sickness', label: 'Motion sickness', icon: '🚗' },
    { to: '/traveller/offline', label: 'Offline travel', icon: '📶' },
  ]

  return (
    <>
      {items.map((item) => (
        <SideLink key={item.label} item={item} onNavigate={onNavigate} />
      ))}
    </>
  )
}

interface SidebarProps {
  role: Role
  /** Mobile drawer state; on desktop the sidebar is always visible */
  open: boolean
  onClose: () => void
}

export default function Sidebar({ role, open, onClose }: SidebarProps) {
  const nav = (onNavigate?: () => void) => (
    <nav aria-label={role === 'company' ? 'Company' : 'Traveller'} className="flex h-full flex-col gap-0.5 p-3">
      {role === 'company' ? <CompanyNav onNavigate={onNavigate} /> : <TravellerNav onNavigate={onNavigate} />}
      <div className="mt-auto border-t border-navy/10 pt-3">
        <SideLink item={{ to: '/profile', label: 'Profile', icon: '👤' }} onNavigate={onNavigate} />
      </div>
    </nav>
  )

  return (
    <>
      {/* Desktop: fixed column under the 72px top bar */}
      <aside className="sticky top-[72px] hidden h-[calc(100vh-72px)] w-60 shrink-0 overflow-y-auto border-r border-navy/10 bg-white lg:block">
        {nav()}
      </aside>

      {/* Phone/tablet: slide-in drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-navy/40" onClick={onClose} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto bg-white shadow-xl">
            <div className="flex h-[72px] items-center justify-between border-b border-navy/10 px-4">
              <span className="text-lg font-extrabold uppercase tracking-tight text-navy">Globetrottr</span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-2 text-navy hover:bg-mint/60"
                aria-label="Close menu"
              >
                ✕
              </button>
            </div>
            {nav(onClose)}
          </aside>
        </div>
      )}
    </>
  )
}
