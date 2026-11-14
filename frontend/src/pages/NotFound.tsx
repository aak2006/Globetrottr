import { Link } from 'react-router-dom'
import { buttonStyles } from '../components/ui'
import { useAuth } from '../lib/authContext'

/** Globe with a plane on a dashed orbit. Pure SVG, theme colours only. */
function Globe() {
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="nf-ocean" cx="38%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#5DB0FF" />
          <stop offset="60%" stopColor="#1689F8" />
          <stop offset="100%" stopColor="#124076" />
        </radialGradient>
        <clipPath id="nf-sphere">
          <circle cx="100" cy="100" r="78" />
        </clipPath>
      </defs>

      {/* Back half of the orbit (behind the globe) */}
      <ellipse cx="100" cy="100" rx="98" ry="34" transform="rotate(-18 100 100)" fill="none" stroke="#124076" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="6 6" />

      <circle cx="100" cy="100" r="78" fill="url(#nf-ocean)" />
      {/* Continents: simple blobs, sage like the theme's "approved" green */}
      <g clipPath="url(#nf-sphere)" fill="#7FB069">
        <path d="M40 58c10-12 30-16 42-8 8 6 2 16 10 22 6 5 2 15-8 16-10 2-12 12-22 12-12 0-20-10-22-22-2-8-6-12 0-20z" />
        <path d="M70 118c8-4 18 0 22 8 4 9 0 18 2 28 1 8-6 14-12 10-8-5-8-16-14-22-6-7-6-20 2-24z" />
        <path d="M112 46c12-6 30-4 40 6 8 8 6 18 14 24 6 5 4 14-4 16-10 2-14-6-24-4-10 3-20-2-24-10-4-9-12-26-2-32z" />
        <path d="M128 112c10-4 22 2 26 12 3 8-2 16-10 18-9 2-14 10-22 6-7-4-4-14-6-22-1-6 4-12 12-14z" />
      </g>
      {/* Soft shine */}
      <ellipse cx="72" cy="64" rx="26" ry="16" fill="#fff" opacity="0.18" />

      {/* Front half of the orbit + plane riding it */}
      <g className="nf-orbit">
        <path d="M2 100 A98 34 0 0 0 198 100" transform="rotate(-18 100 100)" fill="none" stroke="#124076" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="6 6" />
        <g transform="rotate(-18 100 100) translate(150 128) rotate(-12)">
          {/* Plane */}
          <path d="M-14 0 L10 -2 L16 0 L10 2 Z" fill="#fff" />
          <path d="M-2 -1 L-8 -12 L-3 -12 L6 -1 Z M-2 1 L-8 12 L-3 12 L6 1 Z" fill="#fff" />
          <path d="M-13 -1 L-17 -6 L-14 -6 L-10 -1 Z M-13 1 L-17 6 L-14 6 L-10 1 Z" fill="#fff" />
        </g>
      </g>
    </svg>
  )
}

function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 64 32" className={className} aria-hidden="true">
      <path d="M14 30h38a10 10 0 0 0 0-20 14 14 0 0 0-26-4A11 11 0 0 0 14 30z" fill="currentColor" />
    </svg>
  )
}

function Hills({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 220 70" className={className} aria-hidden="true">
      <path d="M0 70 L50 22 L78 44 L110 10 L160 56 L180 40 L220 70 Z" fill="currentColor" />
      <path d="M104 16 L110 10 L116 16 L112 15 L110 18 L108 15 Z" fill="#fff" opacity="0.9" />
      {/* Dashed trail + pin */}
      <path d="M20 58 C 60 40, 90 66, 140 48" fill="none" stroke="#1689F8" strokeOpacity="0.7" strokeWidth="1.6" strokeDasharray="4 4" />
      <path d="M150 20c-6 0-10 4-10 10 0 7 10 16 10 16s10-9 10-16c0-6-4-10-10-10z" fill="#1689F8" />
      <circle cx="150" cy="30" r="3.5" fill="#fff" />
    </svg>
  )
}

/** Friendly "page not found" for any unknown URL. */
export default function NotFound() {
  const { user } = useAuth()
  const home = user?.role === 'company' ? '/company/dashboard' : user?.role === 'traveller' ? '/traveller/dashboard' : '/'

  return (
    <section className="relative isolate mx-auto flex max-w-3xl flex-col items-center overflow-hidden px-4 py-10 text-center">
      {/* Soft sky blob behind everything */}
      <div aria-hidden="true" className="absolute inset-x-0 top-4 -z-10 mx-auto h-[70%] max-w-2xl rounded-[40%] bg-sky/10 blur-2xl" />
      <Cloud className="nf-float absolute left-[6%] top-16 -z-10 w-16 text-sky/25 sm:w-24" />
      <Cloud className="nf-float-slow absolute right-[8%] top-28 -z-10 w-14 text-sky/25 sm:w-20" />
      <Cloud className="absolute right-[22%] top-6 -z-10 w-10 text-sky/20" />

      <div className="flex items-center justify-center font-black leading-none text-navy" aria-hidden="true">
        <span className="text-[7rem] sm:text-[11rem]">4</span>
        <span className="relative -mx-1 h-28 w-28 sm:-mx-2 sm:h-44 sm:w-44">
          <Globe />
        </span>
        <span className="text-[7rem] sm:text-[11rem]">4</span>
      </div>

      <div className="relative mt-2 w-full">
        <Hills className="absolute -left-4 bottom-0 -z-10 hidden w-56 text-sky/15 sm:block" />
        <Hills className="absolute -right-4 bottom-0 -z-10 hidden w-56 -scale-x-100 text-sky/15 sm:block" />
        <h1 className="text-4xl">Error 404</h1>
        <p className="mt-2 text-lg text-ink/60">Page not found</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink/60">
          Looks like this route went off the map. Let's get you back on track.
        </p>
        <Link to={home} className={`${buttonStyles('outline', 'md')} mt-6 rounded-full px-6`}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 11l9-8 9 8" />
            <path d="M5 10v10h14V10" />
          </svg>
          Go to {user ? 'my dashboard' : 'Home'}
        </Link>
      </div>
    </section>
  )
}
