import { Button } from '../../../components/ui'
import type { ControlledDivergenceTrip } from '../../../types/divergence'

interface TripOverviewHeaderProps {
  trip: ControlledDivergenceTrip
  activeSubgroupsCount: number
  isTravellerView: boolean
  onToggleView: () => void
  onResetData: () => void
}

export default function TripOverviewHeader({
  trip,
  activeSubgroupsCount,
  isTravellerView,
  onToggleView,
  onResetData,
}: TripOverviewHeaderProps) {
  return (
    <header className="rounded-xl border border-navy/10 bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="rounded-md bg-cream px-3 py-1 font-mono text-xs font-bold text-navy border border-navy/10">
              {trip.trip_id}
            </span>
            <span className="rounded-md bg-mint/40 px-3 py-1 text-xs font-semibold text-sage-dark border border-sage/30">
              📍 {trip.destination}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-navy">
            Controlled Divergence
          </h1>
          <p className="mt-1 text-sm text-ink/70">
            Day {trip.current_day} · {trip.simulated_time} · {activeSubgroupsCount} subgroups · {trip.total_travellers} travellers
          </p>
        </div>

        {/* View Switcher & Demo Reset */}
        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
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
            title="Reset divergence state to initial mock data"
          >
            ↺ Reset
          </Button>
        </div>
      </div>

    </header>
  )
}
