import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertBanner, Card, EmptyState, Spinner, TripStatusBadge, buttonStyles } from '../../components/ui'
import { tripsService } from '../../services/tripsService'
import { useAuth } from '../../lib/authContext'
import { cn } from '../../lib/cn'
import { deriveTripStatus, formatDateRange } from '../../lib/trips'
import type { TripStatus, TripSummary } from '../../types'

type Filter = 'all' | TripStatus
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'generated', label: 'Awaiting review' },
  { value: 'approved', label: 'Approved' },
]

function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card padding="md">
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">{label}</p>
      <p className="mt-2 text-4xl font-bold text-navy">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/60">{hint}</p>}
    </Card>
  )
}

function TripRow({ summary }: { summary: TripSummary }) {
  const { trip, options } = summary
  const status = deriveTripStatus(options)
  const dates = formatDateRange(trip.start_date, trip.end_date)
  const approved = options.filter((o) => o.status === 'approved').length
  const pending = options.filter((o) => o.status === 'pending_approval').length

  const progress =
    status === 'draft'
      ? 'No options generated yet'
      : `${approved} of ${options.length} options approved${pending > 0 ? `, ${pending} awaiting review` : ''}`

  return (
    <Card padding="md" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-xl">{trip.title}</h3>
          <TripStatusBadge status={status} />
        </div>
        <p className="mt-1 text-sm text-ink/70">
          {[
            trip.destination,
            `${trip.days.length} ${trip.days.length === 1 ? 'day' : 'days'}`,
            dates,
            trip.group_size ? `${trip.group_size} travellers` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="mt-1 text-xs text-ink/60">{progress}</p>
      </div>

      <div className="flex shrink-0 gap-2">
        {status === 'approved' ? (
          <>
            <Link to={`/company/trips/${trip.trip_id}/planner?stage=approve`} className={buttonStyles('outline', 'sm')}>
              View approval
            </Link>
            <Link to={`/company/trips/${trip.trip_id}/group`} className={buttonStyles('primary', 'sm')}>
              Manage group
            </Link>
          </>
        ) : (
          // Draft trips open the planner on "Generate itineraries"; generated ones on "Review and edit"
          <Link to={`/company/trips/${trip.trip_id}/planner`} className={buttonStyles('primary', 'sm')}>
            {status === 'draft' ? 'Generate options' : 'Review options'}
          </Link>
        )}
      </div>
    </Card>
  )
}

export default function CompanyDashboard() {
  const { user } = useAuth()
  const [filter, setFilter] = useState<Filter>('all')
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['trip-summaries'],
    queryFn: () => tripsService.fetchTripSummaries(),
  })

  const summaries = data ?? []
  const statusOf = (s: TripSummary) => deriveTripStatus(s.options)
  const visible = filter === 'all' ? summaries : summaries.filter((s) => statusOf(s) === filter)
  const travellers = summaries.reduce((sum, s) => sum + (s.trip.group_size ?? 0), 0)

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-sage">{user?.companyName ?? 'Your company'}</p>
          <h1 className="text-4xl">Welcome back{user ? `, ${user.name.split(' ')[0]}` : ''}</h1>
          <p className="mt-1 text-sm text-ink/70">Upload an itinerary, review the AI options and approve what travellers see.</p>
        </div>
        <Link to="/company/trips/new" className={buttonStyles('primary', 'lg')}>
          + Create trip
        </Link>
      </header>

      {isPending && (
        <div className="flex justify-center py-16">
          <Spinner label="Loading your trips" />
        </div>
      )}

      {isError && (
        <AlertBanner variant="error" title="Couldn't load your trips">
          <button type="button" onClick={() => refetch()} className="underline">
            Try again
          </button>
        </AlertBanner>
      )}

      {data && (
        <>
          <section aria-label="Summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Total trips" value={summaries.length} />
            <StatCard label="Awaiting review" value={summaries.filter((s) => statusOf(s) === 'generated').length} hint="Options need your approval" />
            <StatCard label="Approved" value={summaries.filter((s) => statusOf(s) === 'approved').length} hint="Visible to travellers" />
            <StatCard label="Travellers" value={travellers > 0 ? travellers : '—'} hint="Across all trips" />
          </section>

          <section aria-label="Trips" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">Your trips</h2>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter trips by status">
                {FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={filter === f.value}
                    onClick={() => setFilter(f.value)}
                    className={cn(
                      'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                      filter === f.value
                        ? 'border-navy bg-navy text-cream'
                        : 'border-navy/20 bg-white text-navy hover:border-navy/50',
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {summaries.length === 0 ? (
              <EmptyState
                title="No trips yet"
                description="Upload a master itinerary and the AI will draft Relaxed, Balanced and Adventure options for you to review."
                action={<Link to="/company/trips/new" className={buttonStyles('primary')}>Create your first trip</Link>}
              />
            ) : visible.length === 0 ? (
              <p className="rounded-lg border border-navy/10 bg-white p-6 text-center text-sm text-ink/70">
                No trips match this filter.
              </p>
            ) : (
              <div className="space-y-3">
                {visible.map((s) => (
                  <TripRow key={s.trip.trip_id} summary={s} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
