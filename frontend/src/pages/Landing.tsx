import { Link } from 'react-router-dom'
import { ImageSlot, ItineraryBadge } from '../components/ui'
import type { ItineraryType } from '../components/ui'
import { pill } from '../lib/pills'
import { siteImages as images } from '../lib/siteImages'

const styles: { type: ItineraryType; text: string }[] = [
  { type: 'relaxed', text: 'A gentle pace with fewer stops and time to unwind between activities.' },
  { type: 'balanced', text: 'A mix of sightseeing and light activity, with some free time.' },
  { type: 'adventure', text: 'Treks, safaris and a full day for travellers who want more.' },
]

const services = [
  {
    title: 'Three itineraries from one master plan',
    text: 'Upload your master itinerary and AI drafts Relaxed, Balanced and Adventure options.',
  },
  {
    title: 'Company approval, always',
    text: 'Review, edit and approve every option. Fixed activities stay locked in place.',
  },
  {
    title: 'Matched to every traveller',
    text: 'A short preference quiz recommends the approved itinerary that fits each person.',
  },
]

const gettingStarted = [
  {
    title: 'For travel companies',
    text: 'Upload your master itinerary, review the three AI-generated options, then edit and approve them before anything is published.',
    link: 'Start as a company',
    to: '/auth?mode=register&role=company',
  },
  {
    title: 'For travellers',
    text: 'Take a short quiz and get the approved itinerary that fits your interests, pace and comfort.',
    link: 'Start as a traveller',
    to: '/auth?mode=register&role=traveller',
  },
  {
    title: 'On the journey',
    text: 'Winding-road alerts, comfort suggestions and offline access keep everyone comfortable and connected.',
    link: 'Log in',
    to: '/auth?mode=login',
  },
]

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

const bigHeading = 'font-serif text-5xl font-light leading-none tracking-tight sm:text-7xl'

export default function Landing() {
  return (
    <>
      {/* 1. Hero: full-bleed image, centred title */}
            {/* 1. Hero: glassmorphism backdrop (no photo, no text box) */}
      <section className="relative isolate flex min-h-[34rem] items-center justify-center overflow-hidden bg-linear-to-br from-navy via-navy-dark to-sky pt-[72px] text-center sm:min-h-[44rem]">
        {/* Colour orbs: give the glass something to blur */}
        <div aria-hidden="true" className="absolute -left-20 top-16 z-0 h-96 w-96 rounded-full bg-flame/70 blur-3xl" />
        <div aria-hidden="true" className="absolute -right-16 top-1/3 z-0 h-[26rem] w-[26rem] rounded-full bg-sky/80 blur-3xl" />
        <div aria-hidden="true" className="absolute bottom-0 left-1/3 z-0 h-80 w-80 rounded-full bg-sun/60 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-24 right-1/4 z-0 h-72 w-72 rounded-full bg-sage/70 blur-3xl" />

        {/* Frosted glass panes sitting behind the headline */}
        <div aria-hidden="true" className="absolute left-[6%] top-[22%] z-0 hidden h-72 w-56 -rotate-6 rounded-[2rem] border border-white/40 bg-white/10 shadow-2xl backdrop-blur-2xl sm:block" />
        <div aria-hidden="true" className="absolute right-[7%] top-[16%] z-0 hidden h-80 w-64 rotate-6 rounded-[2rem] border border-white/40 bg-white/10 shadow-2xl backdrop-blur-2xl sm:block" />
        <div aria-hidden="true" className="absolute bottom-[8%] left-[22%] z-0 h-40 w-40 rounded-full border border-white/40 bg-white/15 shadow-xl backdrop-blur-xl" />
        <div aria-hidden="true" className="absolute bottom-[14%] right-[20%] z-0 h-28 w-28 rounded-full border border-white/40 bg-white/15 shadow-xl backdrop-blur-xl" />
        <div aria-hidden="true" className="absolute inset-x-[10%] top-[18%] bottom-[16%] z-0 hidden rounded-[2.5rem] border border-white/25 bg-white/5 backdrop-blur-md lg:block" />

        <div className="relative z-10 px-4 py-20">
          <h1 className="font-serif text-6xl font-light leading-none tracking-tight text-white drop-shadow-[0_4px_24px_rgba(13,49,94,0.55)] sm:text-8xl lg:text-9xl">
            We are <span className="text-sun">Globetrottr</span>
          </h1>
          <p className="mt-6 text-lg font-medium text-white drop-shadow-md sm:text-2xl">Trot Your Own Adventure</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/auth?mode=register&role=company" className={pill('white')}>
              I'm a travel company
            </Link>
            <Link to="/auth?mode=register&role=traveller" className={pill('outlineWhite')}>
              I'm a traveller
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Our story */}
      <section className="bg-sun/35 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid gap-8 md:grid-cols-2 md:gap-16">
            <h2 className={`${bigHeading} text-navy`}>Our Story</h2>
            <p className="text-lg text-ink/80">
              Traditional group travel offers the same fixed itinerary to everyone, ignoring individual interests, pace
              and comfort. Globetrottr is an AI-powered companion that lets travel companies stay in control of bookings
              and schedules, while every traveller gets a journey that fits them.
            </p>
          </div>
          <p className="mt-14 font-serif text-2xl italic text-navy sm:mt-20 sm:text-4xl">
            “A group. Multiple personalised journeys. One connected experience.”
          </p>
        </div>
      </section>

      {/* 3. Three styles with image tiles */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className={`mx-auto max-w-4xl text-center text-navy ${bigHeading}`}>
            Itineraries tailored to your convenience
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-center text-xs uppercase tracking-wide text-ink/70 sm:text-sm">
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
                  <p className="mt-2 text-sm text-ink/80">{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Image band */}
      <ImageSlot label="Image band" src={images.band} className="relative h-48 sm:h-72" />

      {/* 5. What we do (dark) */}
      <section className="bg-navy-dark py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 md:grid-cols-2 md:gap-16">
          <h2 className={`${bigHeading} text-sun`}>What we can do for you</h2>
          <div>
            <ul className="space-y-8">
              {services.map((s) => (
                <li key={s.title}>
                  <h3 className="text-lg font-semibold text-white">{s.title}</h3>
                  <p className="mt-1 max-w-sm text-white/70">{s.text}</p>
                </li>
              ))}
            </ul>
            <Link to="/auth?mode=register&role=company" className={pill('sun', 'mt-12')}>
              Get started
            </Link>
          </div>
        </div>
      </section>

      {/* 6. Getting started (orange) */}
      <section className="bg-flame py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className={`${bigHeading} text-ink`}>Getting started</h2>
          <p className="mt-4 text-ink/80">Three ways in, whoever you are.</p>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {gettingStarted.map((c) => (
              <div key={c.title} className="flex flex-col">
                <h3 className="text-xl font-bold text-ink">{c.title}</h3>
                <p className="mt-2 flex-1 text-ink/85">{c.text}</p>
                <Link to={c.to} className={pill('ink', 'mt-6 self-start')}>
                  {c.link} →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Everything the group needs (green) */}
      <section className="bg-sage py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className={`${bigHeading} text-cream`}>Everything the group needs</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {features.map((f) => (
              <div key={f.id} className="flex items-center gap-4 rounded-2xl bg-cream p-3">
                <ImageSlot
                  label="Image"
                  src={images.features[f.id]}
                  className="relative aspect-[4/3] w-28 shrink-0 rounded-lg sm:w-36"
                />
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wide text-navy">{f.title}</h3>
                  <p className="mt-1 text-sm text-ink/70">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Statement over an image */}
      <section className="relative isolate overflow-hidden bg-navy-dark text-white">
        <ImageSlot label="Background image" src={images.statement} tone="dark" className="absolute inset-0 -z-20" />
        <div className="absolute inset-0 -z-10 bg-navy/60" />
        <div className="mx-auto max-w-6xl px-4 py-28 sm:py-40">
          <p className="max-w-4xl font-serif text-4xl font-light leading-tight tracking-tight sm:text-6xl">
            “Everyone travels together. Nobody travels the same way.”
          </p>
          <p className="mt-10 text-xs uppercase tracking-[0.2em] text-white/70">
            Comfort-aware · Offline-ready · Company-controlled
          </p>
        </div>
      </section>
    </>
  )
}