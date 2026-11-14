import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Badge, Button, AlertBanner } from '../../components/ui'
import { initialTimelineEvents } from '../../mocks/divergenceMockData'
import { mockTravellerTrip } from '../../mocks/travellerOptionsMockData'

export default function JourneyTimeline() {
  const [activeDay, setActiveDay] = useState(2)

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
        <Link to="/" className="hover:text-sage transition-colors">Home</Link>
        <span>/</span>
        <span>Traveller</span>
        <span>/</span>
        <span className="text-sage font-semibold">Group Journey Timeline</span>
      </nav>

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage">
            Live Group Journey • {mockTravellerTrip.destination}
          </p>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-navy">Journey Timeline</h1>
          <p className="mt-1 text-sm text-ink/70">
            Follow group milestones, synchronized departure calls, and controlled divergence rendezvous points.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link to="/traveller/motion-sickness">
            <Button variant="outline" size="sm">
              Motion Sickness Mode 🚗
            </Button>
          </Link>
          <Link to="/traveller/options">
            <Button variant="secondary" size="sm">
              Itinerary Options →
            </Button>
          </Link>
        </div>
      </header>

      {/* Live Notice Banner */}
      <AlertBanner variant="info" title="Day 2 Controlled Divergence Active">
        Subgroups are currently exploring distinct activities. Mandatory reunion is scheduled for 12:30 PM at Hotel Silver Spoons Central Lawn.
      </AlertBanner>

      {/* Day Selector Pills */}
      <div className="flex items-center gap-2" role="tablist">
        {[1, 2, 3].map((d) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={activeDay === d}
            onClick={() => setActiveDay(d)}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
              activeDay === d
                ? 'bg-navy text-cream shadow-xs'
                : 'bg-white text-navy border border-navy/20 hover:border-navy/40'
            }`}
          >
            Day {d} {d === 2 ? '• Today' : ''}
          </button>
        ))}
      </div>

      {/* Day Sequence Card */}
      <Card padding="lg" className="space-y-6">
        <div className="flex items-center justify-between border-b border-navy/10 pb-4">
          <div>
            <h2 className="text-2xl font-bold text-navy">
              Day {activeDay} Schedule & Rendezvous Points
            </h2>
            <p className="text-xs text-ink/60 mt-0.5">
              Munnar Central Highlands • All timings synced with trip coordinator
            </p>
          </div>

          <Badge variant="navy">
            {activeDay === 2 ? 'In Progress' : activeDay === 1 ? 'Completed' : 'Upcoming'}
          </Badge>
        </div>

        {/* Timeline Sequence */}
        <div className="relative pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-navy/15 space-y-6">
          {initialTimelineEvents.map((evt) => {
            const isCompleted = evt.status === 'completed'
            const isInProgress = evt.status === 'in_progress'

            return (
              <div key={evt.event_id} className="relative group">
                {/* Node Bullet */}
                <div
                  className={`absolute -left-6 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs ${
                    evt.is_deadline
                      ? 'bg-flame ring-4 ring-flame/20'
                      : isCompleted
                      ? 'bg-sage'
                      : isInProgress
                      ? 'bg-navy ring-2 ring-sky'
                      : 'bg-stone-300'
                  }`}
                />

                <div
                  className={`rounded-xl border p-4 transition-all ${
                    evt.is_deadline
                      ? 'border-flame/30 bg-flame/5'
                      : isInProgress
                      ? 'border-navy/20 bg-mint/30'
                      : 'border-navy/10 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-cream border border-navy/10 text-navy">
                        {evt.time}
                      </span>
                      <h3 className="text-base font-bold text-navy">{evt.title}</h3>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        isCompleted
                          ? 'bg-mint text-sage-dark'
                          : isInProgress
                          ? 'bg-navy text-cream'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {evt.is_deadline ? 'Deadline' : evt.status}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-ink/80 leading-relaxed">{evt.description}</p>
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
