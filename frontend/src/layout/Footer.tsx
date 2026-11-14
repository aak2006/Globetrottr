import { Link } from 'react-router-dom'
import { siteInfo } from '../lib/siteInfo'

const year = new Date().getFullYear()

export default function Footer({ marketing }: { marketing: boolean }) {
  // App pages (dashboard, quiz...) only get a slim line
  if (!marketing) {
    return (
      <footer className="border-t border-navy/10 py-6 text-center text-sm text-ink/60">
        Globetrottr · One group. Multiple personalised journeys. One connected experience.
      </footer>
    )
  }

  const heading = 'text-xs font-semibold uppercase tracking-[0.2em] text-sun'
  const link = 'text-white/70 hover:text-white'

  return (
    <footer className="bg-navy-dark text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-3">
        <div>
          <p className="text-xl font-extrabold uppercase tracking-tight">Globetrottr</p>
          <p className="mt-3 max-w-xs text-sm text-white/70">
            One group. Multiple personalised journeys. One connected experience.
          </p>
        </div>

        <div>
          <p className={heading}>Explore</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li>
              <Link to="/" className={link}>
                Home
              </Link>
            </li>
            <li>
              <Link to="/about" className={link}>
                About us
              </Link>
            </li>
            <li>
              <Link to="/contact" className={link}>
                Contact us
              </Link>
            </li>
            <li>
              <Link to="/auth?mode=login" className={link}>
                Log in
              </Link>
            </li>
            <li>
              <Link to="/auth?mode=register&role=traveller" className={link}>
                Sign up
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className={heading}>Get in touch</p>
          <ul className="mt-4 space-y-2 text-sm text-white/70">
            <li>
              <span className="font-semibold text-white">Email</span>{' '}
              <a href={`mailto:${siteInfo.email}`} className="hover:text-white">
                {siteInfo.email}
              </a>
            </li>
            <li>
              <span className="font-semibold text-white">Phone</span> {siteInfo.phone}
            </li>
            <li>
              <span className="font-semibold text-white">Socials</span> {siteInfo.social}
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">
        © {year} Globetrottr. All rights reserved.
      </div>
    </footer>
  )
}