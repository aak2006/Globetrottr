import { Badge, Button } from '../../../components/ui'
import type { ControlledDivergenceTrip } from '../../../types/divergence'

interface TripOverviewHeaderProps {
  trip: ControlledDivergenceTrip
  activeSubgroupsCount: number
  reunitedCount: number
  isTravellerView: boolean
  onToggleView: () => void
  onResetData: () => void
}

export default function TripOverviewHeader({
  trip,
  activeSubgroupsCount,
  reunitedCount,
  isTravellerView,
  onToggleView,
  onResetData,
}: TripOverviewHeaderProps) {
  return (
    <header className="rounded-xl border border-navy/10 bg-white p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="rounded-md bg-cream px-3 py-1 font-mono text-xs font-bold text-navy border border-navy/10">
              {trip.trip_id}
            </span>
            <span className="rounded-md bg-mint/40 px-3 py-1 text-xs font-semibold text-sage-dark border border-sage/30">
              📍 {trip.destination}
            </span>
            <Badge variant="warning">
              ⚡ Controlled Divergence Active
            </Badge>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-navy">
            Controlled Divergence Dashboard
          </h1>
          <p className="mt-1 text-sm text-ink/70">
            Manage temporary group branching, activity safety, and time-bound common reunion for {trip.title}.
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
            {isTravellerView ? 'Switch to Coordinator Mode ⚙️' : 'Switch to Traveller View 👤'}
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

      {/* KPI Cards Grid */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-navy/10 pt-5 text-xs">
        <div className="rounded-lg bg-cream p-3.5 border border-navy/10">
          <span className="text-[10px] font-bold uppercase text-ink/50 block">
            Current Day & Time
          </span>
          <span className="text-sm font-bold text-navy block mt-0.5">
            Day {trip.current_day} • {trip.simulated_time}
          </span>
          <span className="text-[11px] text-ink/60">{trip.current_date}</span>
        </div>

        <div className="rounded-lg bg-cream p-3.5 border border-navy/10">
          <span className="text-[10px] font-bold uppercase text-ink/50 block">
            Active Subgroups
          </span>
          <span className="text-sm font-bold text-navy block mt-0.5">
            {activeSubgroupsCount} Subgroups
          </span>
          <span className="text-[11px] text-ink/60">{trip.total_travellers} Total Travellers</span>
        </div>

        <div className="rounded-lg bg-cream p-3.5 border border-navy/10">
          <span className="text-[10px] font-bold uppercase text-ink/50 block">
            Scheduled Reunion
          </span>
          <span className="text-sm font-bold text-flame-dark block mt-0.5">
            ⏰ {trip.reunion.scheduled_time} (Deadline)
          </span>
          <span className="text-[11px] text-ink/60">{reunitedCount} / {activeSubgroupsCount} Reunited</span>
        </div>

        <div className="rounded-lg bg-cream p-3.5 border border-navy/10">
          <span className="text-[10px] font-bold uppercase text-ink/50 block">
            Next Fixed Group Activity
          </span>
          <span className="text-sm font-bold text-navy block mt-0.5 truncate" title={trip.reunion.next_fixed_activity}>
            {trip.reunion.next_activity_time} – Feast
          </span>
          <span className="text-[11px] text-ink/60 truncate block" title={trip.reunion.reunion_point}>
            {trip.reunion.reunion_point}
          </span>
        </div>
      </div>
    </header>
  )
}
