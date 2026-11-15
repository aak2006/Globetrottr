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

  const assignedGroup =
    subgroups.find((g) => g.subgroup_id === activeTraveller?.subgroup_id) || subgroups[0]

  if (!assignedGroup) {
    return (
      <div className="space-y-6 rounded-xl border border-navy/10 bg-white p-8 text-center shadow-xs">
        <h2 className="text-2xl font-bold text-navy">Traveller Companion View</h2>
        <p className="text-sm text-ink/70">
          No subgroups have been configured for {trip.title} ({trip.trip_id}) yet.
        </p>
        <Button variant="primary" onClick={onBackToCoordinator}>
          ← Back to Coordinator Dashboard
        </Button>
      </div>
    )
  }

  const reunionHubName =
    trip.reunion?.meeting_point ?? trip.reunion?.reunion_point ?? 'Meeting location not configured'
  const reunionDeadline =
    trip.reunion?.scheduled_time_display ?? trip.reunion?.scheduled_time ?? null

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Traveller Mode Banner */}
      <div className="rounded-xl bg-gradient-to-br from-navy via-navy to-navy-dark p-6 sm:p-8 text-cream shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sun backdrop-blur-sm">
                Traveller Companion View
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-mono text-cream">
                {trip.trip_id}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              My Subgroup & Reunion Briefing
            </h2>
            <p className="mt-1 text-sm text-cream/80 max-w-xl">
              Preview what an individual traveller sees on their mobile device during controlled divergence.
            </p>
          </div>

          <Button
            variant="secondary"
            onClick={onBackToCoordinator}
            className="self-start sm:self-center font-bold"
          >
            ← Back to Coordinator Dashboard
          </Button>
        </div>

        {/* Traveller Persona Selector */}
        <div className="mt-6 pt-5 border-t border-white/20 flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-sun shrink-0">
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
              className="bg-white text-navy text-xs font-semibold py-1.5"
            />
          </div>
        </div>
      </div>

      {/* Traveller Personal Plan Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Assigned Activity & Leader */}
        <div className="rounded-xl border border-navy/10 bg-white p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center justify-between border-b border-navy/10 pb-4">
            <div className="flex items-center gap-3">
              <span
                className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl text-white shadow-xs"
                style={{ backgroundColor: assignedGroup.color }}
              >
                {assignedGroup.icon}
              </span>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-ink/50 block">
                  Your Divergence Subgroup
                </span>
                <h3 className="text-xl font-bold text-navy">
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
              <span className="text-[10px] uppercase font-bold text-ink/50 block">
                Activity Details
              </span>
              <h4 className="text-base font-bold text-navy mt-0.5">
                {assignedGroup.activity.name}
              </h4>
              <p className="text-ink/70 leading-relaxed mt-1 text-sm">
                {assignedGroup.activity.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg bg-cream p-3.5 border border-navy/10">
              <div>
                <span className="text-[10px] uppercase font-bold text-ink/50 block">Location</span>
                <span className="font-semibold text-navy block mt-0.5">
                  {assignedGroup.location.name}
                </span>
                <span className="text-[11px] text-ink/60">{assignedGroup.location.address}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-ink/50 block">Activity Timings</span>
                <span className="font-semibold text-navy block mt-0.5">
                  {assignedGroup.start_time} – {assignedGroup.expected_completion_time}
                </span>
                <span className="text-[11px] text-ink/60">Depart for reunion: {assignedGroup.planned_return_time}</span>
              </div>
            </div>

            {/* Leader Contact */}
            <div className="rounded-lg border border-navy/10 bg-cream p-4">
              <span className="text-[10px] uppercase font-bold text-ink/50 block mb-1">
                Your Designated Group Leader
              </span>
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-navy text-sm block">
                    {assignedGroup.leader.name}
                  </span>
                  <span className="text-[11px] text-ink/60">
                    {assignedGroup.leader.role}
                  </span>
                </div>
                <a
                  href={`tel:${assignedGroup.leader.phone}`}
                  className="rounded-lg bg-navy text-cream px-3 py-1.5 text-xs font-bold shadow-xs hover:bg-navy-dark transition-colors"
                >
                  {assignedGroup.leader.phone}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Mandatory Reunion Instructions */}
        <div className="rounded-xl border border-navy/10 bg-cream p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center justify-between border-b border-navy/10 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy text-white text-2xl shadow-xs">
                📍
              </span>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-sage block">
                  Mandatory Group Reunion Hub
                </span>
                <h3 className="text-xl font-bold text-navy">
                  {trip.reunion ? reunionHubName : 'No reunion deadline configured.'}
                </h3>
              </div>
            </div>

            {reunionDeadline && (
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase text-ink/50 block">
                  Deadline
                </span>
                <span className="font-mono text-base font-extrabold text-flame-dark">
                  {reunionDeadline}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-4 text-xs">
            {trip.reunion ? (
              <>
                <div className="rounded-lg bg-white p-4 border border-navy/10 text-navy">
                  <span className="font-bold text-sm block mb-1 text-navy">
                    ⏱️ Reunion Protocol Reminder
                  </span>
                  <p className="leading-relaxed text-ink/80">
                    Members of <strong>{assignedGroup.name}</strong> should assemble at{' '}
                    <strong>{reunionHubName}</strong>
                    {trip.reunion.address ? ` (${trip.reunion.address})` : ''}
                    {reunionDeadline ? ` by ${reunionDeadline}` : ''}.
                  </p>
                </div>

                {trip.reunion.next_activity && (
                  <div className="rounded-lg bg-white p-4 border border-navy/10 text-navy space-y-1">
                    <span className="text-[10px] font-bold uppercase text-ink/50 block">
                      Next Fixed Group Activity
                    </span>
                    <span className="text-sm font-bold text-navy block">
                      {trip.reunion.next_activity}
                    </span>
                    {trip.reunion.next_activity_time && (
                      <p className="text-ink/60 text-xs">
                        Scheduled at {trip.reunion.next_activity_time}.
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-lg bg-white p-4 border border-navy/10 text-ink/70">
                No reunion deadline or meeting point is currently scheduled for this trip.
              </div>
            )}

            <div className="p-4 rounded-lg bg-mint/40 border border-sage/30 text-sage-dark">
              <span className="font-bold block mb-0.5">Need assistance or running behind?</span>
              <p className="text-xs text-sage-dark/90">
                Contact your leader {assignedGroup.leader.name} or group coordinator immediately.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
