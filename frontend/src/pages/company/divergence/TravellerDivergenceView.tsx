import { useState } from 'react'
import { Badge, Select, Button } from '../../../components/ui'
import type {
  ControlledDivergenceTrip,
  DivergenceSubgroup,
  DivergenceTraveller,
} from '../../../types/divergence'

interface TravellerDivergenceViewProps {
  trip: ControlledDivergenceTrip
  subgroups: DivergenceSubgroup[]
  travellers: DivergenceTraveller[]
  onBackToCoordinator: () => void
}

export default function TravellerDivergenceView({
  trip,
  subgroups,
  travellers,
  onBackToCoordinator,
}: TravellerDivergenceViewProps) {
  const [selectedTravellerId, setSelectedTravellerId] = useState<string>(
    travellers[0]?.traveller_id || ''
  )

  const activeTraveller =
    travellers.find((t) => t.traveller_id === selectedTravellerId) || travellers[0]

  const assignedGroup = subgroups.find(
    (g) => g.subgroup_id === activeTraveller?.subgroup_id
  ) || subgroups[0]

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Traveller Mode Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-800 p-6 sm:p-8 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent backdrop-blur-sm">
                👤 Traveller Companion View
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-mono text-white">
                {trip.trip_id}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              My Subgroup & Reunion Briefing
            </h2>
            <p className="mt-1 text-sm text-brand-100 max-w-xl">
              Preview what an individual traveller sees on their mobile device during controlled divergence.
            </p>
          </div>

          <Button
            variant="secondary"
            onClick={onBackToCoordinator}
            className="self-start sm:self-center font-bold bg-white text-brand-900 hover:bg-brand-50"
          >
            ← Back to Coordinator Dashboard
          </Button>
        </div>

        {/* Traveller Persona Selector */}
        <div className="mt-6 pt-5 border-t border-white/20 flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-accent shrink-0">
            Previewing As:
          </span>
          <div className="w-full sm:w-80">
            <Select
              options={travellers.map((t) => {
                const grp = subgroups.find((g) => g.subgroup_id === t.subgroup_id)
                return {
                  value: t.traveller_id,
                  label: `${t.name} (${grp?.name || 'Group'})`,
                }
              })}
              value={selectedTravellerId}
              onChange={(e) => setSelectedTravellerId(e.target.value)}
              className="bg-white text-slate-900 text-xs font-semibold py-1.5"
            />
          </div>
        </div>
      </div>

      {/* Traveller Personal Plan Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Assigned Activity & Leader */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <span
                className="flex h-12 w-12 items-center justify-center rounded-2xl text-2xl text-white shadow-xs"
                style={{ backgroundColor: assignedGroup.color }}
              >
                {assignedGroup.icon}
              </span>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Your Divergence Subgroup
                </span>
                <h3 className="text-xl font-bold text-slate-900">
                  {assignedGroup.name}
                </h3>
              </div>
            </div>

            <Badge
              variant={
                assignedGroup.status === 'Reunited'
                  ? 'success'
                  : assignedGroup.status === 'Delayed'
                  ? 'danger'
                  : 'warning'
              }
              className="text-xs font-bold"
            >
              {assignedGroup.status}
            </Badge>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                Activity Details
              </span>
              <h4 className="text-base font-bold text-slate-900 mt-0.5">
                {assignedGroup.activity.name}
              </h4>
              <p className="text-slate-600 leading-relaxed mt-1 text-sm">
                {assignedGroup.activity.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-3.5 border border-slate-100">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Location</span>
                <span className="font-semibold text-slate-800 block mt-0.5">
                  📍 {assignedGroup.location.name}
                </span>
                <span className="text-[11px] text-slate-500">{assignedGroup.location.address}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Activity Timings</span>
                <span className="font-semibold text-slate-800 block mt-0.5">
                  ⏰ {assignedGroup.start_time} – {assignedGroup.expected_completion_time}
                </span>
                <span className="text-[11px] text-slate-500">Depart for reunion: {assignedGroup.planned_return_time}</span>
              </div>
            </div>

            {/* Leader Contact */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Your Designated Group Leader
              </span>
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 text-sm block">
                    {assignedGroup.leader.name}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {assignedGroup.leader.role}
                  </span>
                </div>
                <a
                  href={`tel:${assignedGroup.leader.phone}`}
                  className="rounded-xl bg-brand-500 text-white px-3 py-1.5 text-xs font-bold shadow-xs hover:bg-brand-600 transition-colors"
                >
                  📞 {assignedGroup.leader.phone}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Mandatory Reunion Instructions */}
        <div className="rounded-3xl border-2 border-rose-200 bg-gradient-to-br from-rose-50/60 via-white to-white p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-rose-100 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-600 text-white text-2xl shadow-xs">
                📍
              </span>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">
                  Mandatory Group Reunion Hub
                </span>
                <h3 className="text-xl font-bold text-slate-900">
                  {trip.reunion.reunion_point}
                </h3>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Deadline
              </span>
              <span className="font-mono text-base font-extrabold text-rose-700">
                {trip.reunion.scheduled_time}
              </span>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div className="rounded-2xl bg-rose-100/50 p-4 border border-rose-200 text-rose-950">
              <span className="font-bold text-sm block mb-1">
                ⏱️ Reunion Protocol Reminder
              </span>
              <p className="leading-relaxed">
                All travellers from Adventure, Sightseeing, and Relaxation groups must assemble
                at <strong>{trip.reunion.reunion_point}</strong> ({trip.reunion.address}) promptly
                by <strong>{trip.reunion.scheduled_time}</strong>.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200 text-slate-700 space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Next Fixed Group Activity
              </span>
              <span className="text-sm font-bold text-slate-900 block">
                🍽️ {trip.reunion.next_fixed_activity}
              </span>
              <p className="text-slate-500 text-xs">
                Commences at {trip.reunion.next_activity_time} in the heritage banquet hall immediately after headcount verification.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900">
              <span className="font-bold block mb-0.5">Need assistance or running behind?</span>
              <p className="text-xs text-emerald-800">
                Contact your leader {assignedGroup.leader.name} or group coordinator immediately.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
