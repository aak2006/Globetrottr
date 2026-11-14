import { Button, Badge } from '../../../components/ui'
import type {
  ControlledDivergenceTrip,
  DivergenceSubgroup,
  SubgroupStatus,
} from '../../../types/divergence'

interface ReunionStatusSectionProps {
  trip: ControlledDivergenceTrip
  subgroups: DivergenceSubgroup[]
  onUpdateStatus: (subgroupId: string, newStatus: SubgroupStatus) => void
  onInspectSubgroup: (subgroupId: string) => void
}

export default function ReunionStatusSection({
  trip,
  subgroups,
  onUpdateStatus,
  onInspectSubgroup,
}: ReunionStatusSectionProps) {
  const reunitedCount = subgroups.filter((g) => g.status === 'Reunited').length
  const returningCount = subgroups.filter((g) => g.status === 'Returning').length
  const delayedSubgroups = subgroups.filter((g) => g.status === 'Delayed')
  const isAllReunited = reunitedCount === subgroups.length

  return (
    <div className="rounded-xl border border-navy/10 bg-white p-6 sm:p-8 shadow-sm space-y-6">
      {/* Top Header & Countdown */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-navy/10 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream text-navy font-bold text-lg border border-navy/10">
              📍
            </span>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-sage block">
                Primary Reunion Hub
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-navy">
                {trip.reunion.reunion_point}
              </h2>
            </div>
          </div>
          <p className="mt-1 text-xs text-ink/70 pl-11">
            {trip.reunion.address} • All subgroups must reassemble here.
          </p>
        </div>

        {/* Countdown Pill */}
        <div className="rounded-xl bg-navy text-cream p-4 shadow-sm text-center shrink-0 border border-navy-dark">
          <span className="text-[10px] uppercase font-bold tracking-wider text-cream/70 block">
            Reunion Deadline
          </span>
          <span className="text-2xl font-black block mt-0.5 text-sun">
            {trip.reunion.scheduled_time}
          </span>
          <span className="text-[11px] font-semibold text-cream bg-white/15 px-2 py-0.5 rounded-full inline-block mt-1">
            ⏱️ ~45 mins remaining
          </span>
        </div>
      </div>

      {/* DELAYED WARNING BANNER if any subgroup is delayed */}
      {delayedSubgroups.length > 0 && (
        <div className="rounded-xl border border-flame/40 bg-flame/10 p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚨</span>
            <div>
              <h4 className="font-bold text-flame-dark text-sm">
                CRITICAL DIVERGENCE DELAY ALERT
              </h4>
              <p className="text-xs text-ink/80 mt-0.5 leading-relaxed">
                {delayedSubgroups.map((g) => g.name).join(', ')} has been marked as{' '}
                <strong>DELAYED</strong>. The group coordinator should contact leader{' '}
                {delayedSubgroups.map((g) => `${g.leader.name} (${g.leader.phone})`).join(', ')}{' '}
                to expedite return transit before the {trip.reunion.scheduled_time} deadline.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Subgroup Reunion Progress Cards */}
      <div>
        <div className="flex items-center justify-between text-xs font-semibold text-navy mb-3">
          <span>Subgroup Reunion Status ({reunitedCount} / {subgroups.length} Reunited)</span>
          <span className="text-ink/60">
            {returningCount} Returning • {delayedSubgroups.length} Delayed
          </span>
        </div>

        {/* Progress bar */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-cream border border-navy/10 mb-5">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isAllReunited ? 'bg-sage' : 'bg-sun-dark'
            }`}
            style={{ width: `${Math.round((reunitedCount / subgroups.length) * 100)}%` }}
          />
        </div>

        {/* Subgroups Live Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {subgroups.map((group) => {
            const isReunited = group.status === 'Reunited'
            const isDelayed = group.status === 'Delayed'
            const isReturning = group.status === 'Returning'

            return (
              <div
                key={group.subgroup_id}
                className={`rounded-xl border p-4 transition-all shadow-xs ${
                  isDelayed
                    ? 'border-flame/40 bg-flame/5 ring-1 ring-flame/20'
                    : isReunited
                    ? 'border-sage/40 bg-mint/30'
                    : 'border-navy/10 bg-cream/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{group.icon}</span>
                    <h4 className="font-bold text-navy text-sm">{group.name}</h4>
                  </div>

                  <Badge
                    variant={
                      isReunited
                        ? 'success'
                        : isDelayed
                        ? 'danger'
                        : isReturning
                        ? 'warning'
                        : 'default'
                    }
                    className="text-[10px] font-bold"
                  >
                    {group.status}
                  </Badge>
                </div>

                <div className="space-y-1 text-xs text-ink/70 mb-4">
                  <p className="truncate">
                    <strong>Leader:</strong> {group.leader.name}
                  </p>
                  <p className="truncate">
                    <strong>Location:</strong> {group.location.name}
                  </p>
                  <p>
                    <strong>Travellers:</strong> {group.traveller_ids.length} members
                  </p>
                </div>

                {/* Coordinator manual status triggers */}
                <div className="border-t border-navy/10 pt-3 flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant={isReturning ? 'secondary' : 'ghost'}
                    onClick={() => onUpdateStatus(group.subgroup_id, 'Returning')}
                    className="text-[10px] px-2 py-1 h-auto"
                    disabled={isReturning}
                  >
                    Set Returning
                  </Button>

                  <Button
                    size="sm"
                    variant={isReunited ? 'secondary' : 'ghost'}
                    onClick={() => onUpdateStatus(group.subgroup_id, 'Reunited')}
                    className="text-[10px] px-2 py-1 h-auto"
                    disabled={isReunited}
                  >
                    Set Reunited ✓
                  </Button>

                  <Button
                    size="sm"
                    variant={isDelayed ? 'danger' : 'ghost'}
                    onClick={() => onUpdateStatus(group.subgroup_id, 'Delayed')}
                    className="text-[10px] px-2 py-1 h-auto"
                    disabled={isDelayed}
                  >
                    Mark Delayed ⚠️
                  </Button>

                  <button
                    type="button"
                    onClick={() => onInspectSubgroup(group.subgroup_id)}
                    className="text-[11px] font-semibold text-sage hover:text-sage-dark hover:underline w-full text-center mt-1 pt-1"
                  >
                    View Members & Details →
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Next fixed activity reminder */}
      <div className="rounded-lg bg-cream p-4 border border-navy/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-base">🍽️</span>
          <div>
            <span className="font-bold text-navy">
              Next Common Group Activity: {trip.reunion.next_fixed_activity}
            </span>
            <span className="text-ink/60 block">
              Scheduled immediately following reunion at {trip.reunion.next_activity_time}.
            </span>
          </div>
        </div>

        <Badge variant="navy">
          Mandatory for all 18 travellers
        </Badge>
      </div>
    </div>
  )
}
