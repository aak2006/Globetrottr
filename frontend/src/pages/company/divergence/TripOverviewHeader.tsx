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
    <header className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="rounded-full bg-brand-50 px-3 py-1 font-mono text-xs font-bold text-brand-700 border border-brand-100">
              {trip.trip_id}
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
              📍 {trip.destination}
            </span>
            <Badge variant="warning">
              ⚡ Controlled Divergence Active
            </Badge>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Controlled Divergence Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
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
            className="text-xs text-slate-400 hover:text-slate-600"
            title="Reset divergence state to initial mock data"
          >
            ↺ Reset
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-100 pt-5 text-xs">
        <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-100">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">
            Current Day & Time
          </span>
          <span className="text-sm font-bold text-slate-900 block mt-0.5">
            Day {trip.current_day} • {trip.simulated_time}
          </span>
          <span className="text-[11px] text-slate-500">{trip.current_date}</span>
        </div>

        <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-100">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">
            Active Subgroups
          </span>
          <span className="text-sm font-bold text-slate-900 block mt-0.5">
            {activeSubgroupsCount} Subgroups
          </span>
          <span className="text-[11px] text-slate-500">{trip.total_travellers} Total Travellers</span>
        </div>

        <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-100">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">
            Scheduled Reunion
          </span>
          <span className="text-sm font-bold text-rose-700 block mt-0.5">
            ⏰ {trip.reunion.scheduled_time} (Deadline)
          </span>
          <span className="text-[11px] text-slate-500">{reunitedCount} / {activeSubgroupsCount} Reunited</span>
        </div>

        <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-100">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">
            Next Fixed Group Activity
          </span>
          <span className="text-sm font-bold text-slate-900 block mt-0.5 truncate" title={trip.reunion.next_fixed_activity}>
            {trip.reunion.next_activity_time} – Feast
          </span>
          <span className="text-[11px] text-slate-500 truncate block" title={trip.reunion.reunion_point}>
            {trip.reunion.reunion_point}
          </span>
        </div>
      </div>
    </header>
  )
}
