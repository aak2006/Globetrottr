import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Badge, Spinner, buttonStyles } from '../../components/ui'
import ReunionAlert from '../../components/ReunionAlert'
import { useDivergenceData } from '../../hooks/useDivergenceData'
import { cn } from '../../lib/cn'
import { mockTravellerTrip } from '../../mocks/travellerOptionsMockData'
import type { DivergenceTimelineEvent } from '../../types/divergence'

function statusBadge(evt: DivergenceTimelineEvent) {
  if (evt.is_deadline) return <Badge variant="danger">Meet-up</Badge>
  if (evt.status === 'completed') return <Badge variant="success">Done</Badge>
  if (evt.status === 'in_progress') return <Badge variant="navy">Now</Badge>
  return <Badge variant="outline">Later</Badge>
}

export default function JourneyTimeline() {
  const { data } = useDivergenceData()
  const today = data?.trip.current_day
  const [pickedDay, setPickedDay] = useState<number | null>(null)
  const activeDay = pickedDay ?? today ?? 1
  const timelineEvents = data?.timelineEvents ?? []
  const days = Array.from({ length: mockTravellerTrip.total_days }, (_, i) => i + 1)

  return (
    <div className="space-y-8">
      {/* Header: same pattern as the company dashboard */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-sage">{data?.trip.title ?? 'Your trip'}</p>
          <h1 className="text-4xl">Journey timeline</h1>
          <p className="mt-1 text-sm text-ink/70">Where the group is, and when everyone meets again.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/traveller/route-map" className={buttonStyles('outline', 'sm')}>
            Route map
          </Link>
          <Link to="/traveller/updates" className={buttonStyles('secondary', 'sm')}>
            Group updates
          </Link>
        </div>
      </header>

      {data && <ReunionAlert trip={data.trip} />}

      {/* Day pills: same style as the dashboard filters */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a day">
        {days.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={activeDay === d}
            onClick={() => setPickedDay(d)}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
              activeDay === d
                ? 'border-navy bg-navy text-cream'
                : 'border-navy/20 bg-white text-navy hover:border-navy/50',
            )}
          >
            Day {d}
            {d === today ? ' · Today' : ''}
          </button>
        ))}
      </div>

      <Card>
        <h2 className="text-2xl">🕒 Day {activeDay}</h2>

        {!data ? (
          <div className="py-8">
            <Spinner size="sm" />
          </div>
        ) : activeDay !== today ? (
          // Only today's live plan exists in the shared data
          <p className="mt-4 rounded-lg border border-navy/10 bg-cream p-6 text-center text-sm text-ink/70">
            {activeDay < (today ?? 0)
              ? `Day ${activeDay} is done. Its timeline isn't kept here.`
              : `Day ${activeDay}'s timeline appears here on the day.`}{' '}
            <Link to="/traveller/options" className="font-medium text-sky hover:underline">
              See the full itinerary
            </Link>
          </p>
        ) : (
          <ol className="relative mt-5 space-y-3 pl-6 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-0.5 before:bg-navy/15">
            {timelineEvents.map((evt) => {
              const isNow = evt.status === 'in_progress'
              const showDetail = isNow || evt.is_deadline

              return (
                <li key={evt.event_id} className="relative">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute -left-[22px] top-3 h-3 w-3 rounded-full ring-2 ring-white',
                      evt.is_deadline
                        ? 'bg-flame'
                        : evt.status === 'completed'
                          ? 'bg-sage'
                          : isNow
                            ? 'bg-navy'
                            : 'bg-navy/25',
                    )}
                  />
                  <div
                    className={cn(
                      'rounded-xl border p-3.5',
                      evt.is_deadline
                        ? 'border-flame/40 bg-flame/5'
                        : isNow
                          ? 'border-navy/20 bg-mint/40'
                          : 'border-transparent',
                      evt.status === 'completed' && 'opacity-70',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm">
                        <span className="font-mono font-semibold text-navy">{evt.time}</span>
                        <span className="ml-2 font-semibold text-navy">{evt.title}</span>
                      </p>
                      {statusBadge(evt)}
                    </div>
                    {showDetail && <p className="mt-1.5 text-sm text-ink/70">{evt.description}</p>}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </Card>
    </div>
  )
}
