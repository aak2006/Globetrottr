import { Link } from 'react-router-dom'
import { ImageSlot, ItineraryBadge } from '../components/ui'
import type { ItineraryType } from '../components/ui'

/* ------------------------------------------------------------------ */
/* IMAGES: fill these in one place.                                    */
/* Put files in frontend/public/images/ and write e.g. '/images/hero.jpg'. */
/* Leave '' to keep the placeholder.                                   */
/* ------------------------------------------------------------------ */
const images = {
  hero: '', // full-bleed background behind the glass panels
  relaxed: '',
  balanced: '',
  adventure: '',
  problem: '',
  approach: '',
  forCompanies: '',
  forTravellers: '',
  onTheJourney: '',
  quote: '',
  features: { ai: '', approval: '', match: '', motion: '', offline: '', divergence: '' } as Record<string, string>,
}

const styles: { type: ItineraryType; text: string }[] = [
  { type: 'relaxed', text: 'A gentle pace with fewer stops and time to unwind between activities.' },
  { type: 'balanced', text: 'A mix of sightseeing and light activity, with some free time.' },
  { type: 'adventure', text: 'Treks, safaris and a full day for travellers who want more.' },
]

const problems = [
  {
    title: 'One itinerary for everyone.',
    text: 'Fixed packages ignore interests and pace, so someone is always bored or exhausted.',
  },
  {
    title: 'Winding roads, no warning.',
    text: 'Travellers prone to motion sickness get no heads-up before the curves start.',
  },
  { title: 'Patchy connectivity.', text: 'Hills and remote routes mean the plan disappears exactly when you need it.' },
]

const gettingStarted = [
  {
    key: 'forCompanies',
    title: 'For travel companies',
    text: 'Upload your master itinerary, review the three AI-generated options, then edit and approve them before anything is published.',
    link: 'Start as a company',
    to: '/auth?mode=register&role=company',
  },
  {
    key: 'forTravellers',
    title: 'For travellers',
    text: 'Take a short quiz and get the approved itinerary that fits your interests, pace and comfort.',
    link: 'Start as a traveller',
    to: '/auth?mode=register&role=traveller',
  },
  {
    key: 'onTheJourney',
    title: 'On the journey',
    text: 'Winding-road alerts, comfort suggestions and offline access keep everyone comfortable and connected.',
    link: 'Log in',
    to: '/auth?mode=login',
  },
] as const

const features = [
  {
    id: 'ai',
    title: 'AI itineraries',
    text: 'Relaxed, Balanced and Adventure options built from your master itinerary.',
  },
  {
    id: 'approval',
    title: 'Company approval',
    text: 'Review, edit and approve every option before travellers see it.',
  },
  { id: 'match', title: 'Personal matching', text: 'Each traveller gets the approved itinerary that suits them.' },
  { id: 'motion', title: 'Motion Sickness Mode', text: 'Advance winding-road alerts and comfort suggestions.' },
  { id: 'offline', title: 'Offline access', text: 'Essential trip info keeps working without a signal.' },
  { id: 'divergence', title: 'Controlled divergence', text: 'Different tracks, one reunion point for everyone.' },
]

const pillBase =
  'inline-flex items-center justify-center rounded-full px-7 py-3.5 text-sm font-semibold uppercase tracking-wide transition-colors duration-200'
const pillSun = `${pillBase} bg-sun text-navy hover:bg-sun-dark`
const pillGlass = `${pillBase} border border-white/50 bg-white/15 text-white backdrop-blur-md hover:bg-white/30`


export default function Landing() {
  return (
    <>
      {/* 1. Hero: sunset-over-ocean gradient with a single frosted-glass title panel */}
      <section className="relative isolate overflow-hidden bg-linear-to-br from-navy via-sage to-sky">
        <ImageSlot label="Hero background image" src={images.hero} tone="ghost" className="absolute inset-0 -z-30" />
        {/* colour blobs behind the glass, so the blur has something to catch */}
        <div className="drift absolute -left-24 top-20 -z-20 h-96 w-96 rounded-full bg-sun/60 blur-3xl" />
        <div className="drift-slow absolute -right-20 top-1/3 -z-20 h-[28rem] w-[28rem] rounded-full bg-coral/60 blur-3xl" />
        <div className="drift absolute bottom-[-6rem] left-1/3 -z-20 h-96 w-96 rounded-full bg-dusk/50 blur-3xl" />
        <div className="absolute inset-0 -z-10 bg-navy-dark/10" />

        <div className="mx-auto flex min-h-[34rem] max-w-6xl items-center justify-center px-4 pb-20 pt-32 md:min-h-[40rem] md:pb-28">
          <div className="glass w-full max-w-4xl rounded-[2rem] px-6 py-12 text-center sm:px-14 sm:py-16">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/90">
              AI-powered group travel companion
            </p>
            <h1 className="mt-6 text-7xl sm:text-8xl lg:text-9xl font-light leading-none tracking-tight text-white drop-shadow-sm">
  GlobeTrottr
</h1>
            <p className="mx-auto mt-6 max-w-md text-lg text-white/90">
              Trot your way to the Top. Together.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/auth?mode=register&role=company" className={pillSun}>
                I'm a travel company
              </Link>
              <Link to="/auth?mode=register&role=traveller" className={pillGlass}>
                I'm a traveller
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Three styles with image tiles */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mx-auto max-w-4xl text-center text-4xl font-light tracking-tight text-navy sm:text-6xl">
            Itineraries tailored to your convenience
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-center text-xs uppercase tracking-wide text-navy/70 sm:text-sm">
            Three approved styles, drawn from one master itinerary. Every traveller gets the one that fits their pace.
          </p>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {styles.map((s) => (
              <div key={s.type}>
                <ImageSlot
                  label={`${s.type} image`}
                  src={images[s.type]}
                  className="relative aspect-[4/3] rounded-xl"
                />
                <div className="mt-4">
                  <ItineraryBadge type={s.type} />
                  <p className="mt-2 text-sm text-navy/80">{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Alternating text + image rows */}
      <section className="bg-sky/10 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl space-y-20 px-4">
          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <h2 className="text-4xl font-bold leading-none tracking-tight text-navy sm:text-6xl">
                Group travel today works for nobody
              </h2>
              <ul className="mt-6 space-y-4">
                {problems.map((p) => (
                  <li key={p.title} className="text-navy/80">
                    <span className="font-semibold text-navy">{p.title}</span> {p.text}
                  </li>
                ))}
              </ul>
            </div>
            <ImageSlot label="Problem image" src={images.problem} className="relative aspect-[4/5] rounded-3xl" />
          </div>

          <div className="grid items-center gap-10 md:grid-cols-2">
            <ImageSlot label="Approach image" src={images.approach} className="relative aspect-[4/5] rounded-3xl" />
            <div className="md:text-right">
              <h2 className="text-4xl font-bold leading-none tracking-tight text-navy sm:text-6xl">
                Control for the company, choice for the traveller
              </h2>
              <p className="mt-6 text-navy/80 md:ml-auto md:max-w-md">
                Travellers follow different tracks, and everyone meets again at the reunion point. The company approves
                every option before anything is published, so the group stays together while each journey stays
                personal.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Bright blue: getting started + feature cards */}
      <section className="bg-linear-to-br from-sage-dark via-sage to-forest py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-5xl font-bold tracking-tight text-white sm:text-6xl">Getting started</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {gettingStarted.map((c) => (
              <div key={c.key} className="flex flex-col overflow-hidden rounded-3xl bg-cream">
                <div className="p-3">
                  <ImageSlot
                    label={`${c.title} image`}
                    src={images[c.key]}
                    className="relative aspect-[16/9] rounded-xl"
                  />
                </div>
                <div className="flex-1 px-4 pb-4">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-navy">{c.title}</h3>
                  <p className="mt-3 text-sm text-navy/80">{c.text}</p>
                </div>
                <Link
                  to={c.to}
                  className="mx-3 mb-3 rounded-full bg-white px-4 py-3 text-xs font-semibold uppercase tracking-wide text-navy hover:bg-mint"
                >
                  {c.link} →
                </Link>
              </div>
            ))}
          </div>

          <h2 className="mt-16 text-5xl font-bold tracking-tight text-white sm:text-6xl">Everything the group needs</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {features.map((f) => (
              <div key={f.id} className="flex items-center gap-4 rounded-2xl bg-cream p-3">
                <ImageSlot
                  label="Image"
                  src={images.features[f.id]}
                  className="relative aspect-[4/3] w-28 shrink-0 rounded-lg sm:w-36"
                />
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wide text-navy">{f.title}</h3>
                  <p className="mt-1 text-sm text-navy/70">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Full-width statement over an image */}
      <section className="relative isolate overflow-hidden bg-navy-dark text-white">
        <ImageSlot label="Background image" src={images.quote} tone="dark" className="absolute inset-0 -z-20" />
        <div className="absolute inset-0 -z-10 bg-navy/60" />
        <div className="mx-auto max-w-6xl px-4 py-28 sm:py-40">
          <p className="max-w-4xl text-3xl font-light leading-tight tracking-tight sm:text-5xl">
            “Everyone travels together. Nobody travels the same way.”
          </p>
          <p className="mt-10 text-xs uppercase tracking-[0.2em] text-white/70">
            Comfort-aware · Offline-ready · Company-controlled
          </p>
        </div>
      </section>

      {/* 6. Closing call to action */}
      <section className="px-4 py-16 sm:py-24">
        <div className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-3xl bg-linear-to-br from-navy via-sage to-sky px-8 py-12 sm:px-14 sm:py-16">
          <div className="absolute -right-16 -top-16 -z-10 h-72 w-72 rounded-full bg-coral/50 blur-3xl" />
          <h2 className="max-w-2xl text-4xl font-bold leading-none tracking-tight text-white sm:text-6xl">
            Ready to travel together, differently?
          </h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/auth?mode=register&role=company" className={pillSun}>
              Get started
            </Link>
            <Link to="/auth?mode=login" className={pillGlass}>
              Log in
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}