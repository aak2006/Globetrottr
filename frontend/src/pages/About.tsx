import { Link } from 'react-router-dom'
import { ImageSlot } from '../components/ui'
import { pill } from '../lib/pills'
import { siteImages as images } from '../lib/siteImages'

const principles = [
  {
    title: 'Company-controlled',
    text: 'Travel companies keep control of bookings, schedules and logistics. Nothing reaches a traveller until the company has reviewed and approved it.',
  },
  {
    title: 'Comfort-aware',
    text: 'Motion Sickness Mode warns travellers about winding roads in advance and suggests simple ways to stay comfortable.',
  },
  {
    title: 'Offline-ready',
    text: 'Essential itinerary details and group coordination keep working in the hills and on remote routes, without a continuous connection.',
  },
]

const steps = [
  { title: 'Upload', text: 'The company uploads its master itinerary.' },
  { title: 'Generate', text: 'AI drafts three options: Relaxed, Balanced and Adventure.' },
  { title: 'Approve', text: 'The company reviews, edits and approves every option.' },
  { title: 'Match', text: 'Travellers take a short quiz and get the best fit.' },
  { title: 'Travel', text: 'Everyone journeys together, online or offline.' },
]

// Edit names and roles freely
const team = [
  { id: 'harshita', name: 'Harshita', role: 'Frontend' },
  { id: 'mokshitha', name: 'Mokshitha', role: 'Frontend and Integration' },
  { id: 'aakanksha', name: 'Aakanksha', role: 'Backend' },
  { id: 'akshitha', name: 'Akshitha', role: 'AI / ML' },
  { id: 'sidra', name: 'Sidra', role: 'AI / ML' },
  { id: 'sharanya', name: 'Sharanya', role: 'Data Gathering and Preprocessing' },
  { id: 'hasini', name: 'Hasini', role: 'Data Gathering and Preprocessing' },
  { id: 'sahithi', name: 'Sahithi', role: 'Integration' },
]

const bigHeading = 'font-serif text-5xl font-light leading-none tracking-tight sm:text-7xl'

export default function About() {
  return (
    <>
      {/* Header */}
      <section className="relative isolate overflow-hidden bg-linear-to-b from-navy to-sky/70">
        <ImageSlot label="Header background image" src={images.hero} tone="ghost" className="absolute inset-0 -z-20" />
        <div className="absolute inset-0 -z-10 bg-navy/60" />
        <div className="mx-auto max-w-6xl px-4 py-20 sm:py-32">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/80">About us</p>
          <h1 className="mt-4 max-w-3xl font-serif text-5xl font-light leading-none tracking-tight text-sun sm:text-8xl">
            One group. Many journeys.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/90">
            Globetrottr is an AI-powered group-travel companion that keeps everyone together while letting each
            traveller go their own way.
          </p>
        </div>
      </section>

      {/* The problem */}
      <section className="bg-sun/35 py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2 md:gap-16">
          <h2 className={`${bigHeading} text-navy`}>The problem we solve</h2>
          <div className="space-y-4 text-lg text-ink/80">
            <p>
              Traditional group travel packages offer the same fixed itinerary to everyone, ignoring individual
              interests, preferred pace and travel comfort.
            </p>
            <p>
              Travel companies struggle to personalise while keeping control of bookings, schedules and group logistics.
              Travellers may also get motion sickness on winding routes, and lose connectivity during the journey.
            </p>
          </div>
        </div>
      </section>

      {/* Principles (green) */}
      <section className="bg-sage py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className={`${bigHeading} text-cream`}>What we believe</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {principles.map((p) => (
              <div key={p.title} className="rounded-3xl bg-cream p-6">
                <h3 className="text-xl font-bold text-navy">{p.title}</h3>
                <p className="mt-2 text-ink/80">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works (dark) */}
      <section className="bg-navy-dark py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className={`${bigHeading} text-sun`}>How it works</h2>
          <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className="font-serif text-6xl font-light text-sun/60">{i + 1}</span>
                <h3 className="mt-2 text-lg font-semibold text-white">{s.title}</h3>
                <p className="mt-1 text-sm text-white/70">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Core idea (yellow) */}
      <section className="bg-sun py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <p className="max-w-4xl font-serif text-3xl italic leading-tight text-navy sm:text-5xl">
            “Personalised travel experiences with limited itinerary choices, company-controlled operations and
            comfort-aware assistance.”
          </p>
        </div>
      </section>

      {/* Team */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className={`${bigHeading} text-navy`}>Our team</h2>
          <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">
            {team.map((m) => (
              <div key={m.id}>
                <ImageSlot
                  label={m.name}
                  src={images.team[m.id]}
                  className="relative aspect-square rounded-2xl"
                  imgClassName={
                    m.id === 'sharanya'
                      ? 'object-[43%_60%] scale-[1.8] origin-[43%_56%]'
                      : 'object-[center_20%]'
                  }
                />
                <h3 className="mt-3 text-lg font-bold text-navy">{m.name}</h3>
                <p className="text-sm text-ink/70">{m.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing call to action (orange) */}
      <section className="bg-flame py-14 sm:py-20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4">
          <h2 className="max-w-xl font-serif text-4xl font-light leading-none tracking-tight text-ink sm:text-6xl">
            Questions? Let's talk.
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link to="/contact" className={pill('ink')}>
              Contact us
            </Link>
            <Link to="/auth?mode=register&role=company" className={pill('white')}>
              Get started
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}