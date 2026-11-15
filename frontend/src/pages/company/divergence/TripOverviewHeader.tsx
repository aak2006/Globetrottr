import { Button } from '../../../components/ui'
import type { ControlledDivergenceTrip } from '../../../types/divergence'

interface TripOverviewHeaderProps {
  trip: ControlledDivergenceTrip
  activeSubgroupsCount: number
  isTravellerView: boolean
  onToggleView: () => void
  onResetData: () => void
  onOpenCreateSubgroup?: () => void
}

function formatDaySummary(trip: ControlledDivergenceTrip): string {
  if (trip.status === 'active' && trip.current_day != null) {
    return `Day ${trip.current_day}${trip.total_days ? ` of ${trip.total_days}` : ''}`
  }
  if (trip.status === 'upcoming' && trip.start_date) {
    return `Upcoming (starts ${trip.start_date})`
  }
  if (trip.status === 'completed') {
    return 'Completed trip'
  }
  return trip.total_days ? `${trip.total_days}-day trip (dates not scheduled)` : 'Schedule pending'
}

export default function TripOverviewHeader({
  trip,
  activeSubgroupsCount,
  isTravellerView,
  onToggleView,
  onResetData,
  onOpenCreateSubgroup,
}: TripOverviewHeaderProps) {
  const timeLabel = trip.current_time_display || trip.simulated_time || ''
  return (
    <header className="rounded-xl border border-navy/10 bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="rounded-md bg-cream px-3 py-1 font-mono text-xs font-bold text-navy border border-navy/10">
              {trip.trip_id}
            </span>
            <span className="rounded-md bg-mint/40 px-3 py-1 text-xs font-semibold text-sage-dark border border-sage/30">
              {trip.destination}
            </span>
            <span className="text-xs font-medium text-ink/70">{trip.title}</span>
          </div>

          <h1 className="text-4xl">Controlled Divergence</h1>
          <p className="mt-1 text-sm text-ink/70">
            {formatDaySummary(trip)}
            {timeLabel ? ` · ${timeLabel}` : ''} · {activeSubgroupsCount} subgroup
            {activeSubgroupsCount === 1 ? '' : 's'} · {trip.total_travellers} traveller
            {trip.total_travellers === 1 ? '' : 's'}
          </p>
        </div>

        {/* View Switcher, Configure Subgroup & Reset */}
        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
          {!isTravellerView && onOpenCreateSubgroup && (
            <Button size="sm" variant="primary" onClick={onOpenCreateSubgroup} className="text-xs font-bold">
              + Add Subgroup
            </Button>
          )}

          <Button
            size="sm"
            variant={isTravellerView ? 'primary' : 'outline'}
            onClick={onToggleView}
            className="text-xs font-bold"
          >
            {isTravellerView ? 'Coordinator view' : 'Traveller view'}
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={onResetData}
            className="text-xs text-ink/60 hover:text-navy"
            title="Reset live subgroup statuses back to Diverged"
          >
            ↺ Reset
          </Button>
        </div>
      </div>
    </header>
  )
}
