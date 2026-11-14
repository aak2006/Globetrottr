import { Button, Badge } from '../../../components/ui'
import type {
  ControlledDivergenceTrip,
  DivergenceSubgroup,
  SubgroupStatus,
} from '../../../types/divergence'
import { formatRemaining } from '../../../lib/reunionTime'

interface ReunionStatusSectionProps {
  trip: ControlledDivergenceTrip
  subgroups: DivergenceSubgroup[]
  onUpdateStatus: (subgroupId: string, newStatus: SubgroupStatus) => void
  onInspectSubgroup: (subgroupId: string) => void
}

const statusVariant: Record<SubgroupStatus, 'success' | 'danger' | 'warning' | 'default'> = {
  Reunited: 'success',
  Delayed: 'danger',
  Returning: 'warning',
  Diverged: 'default',
  Together: 'default',
}

export default function ReunionStatusSection({
  trip,
  subgroups,
  onUpdateStatus,
  onInspectSubgroup,
}: ReunionStatusSectionProps) {
  const reunitedCount = subgroups.filter((g) => g.status === 'Reunited').length
  const delayedSubgroups = subgroups.filter((g) => g.status === 'Delayed')
  const isAllReunited = subgroups.length > 0 && reunitedCount === subgroups.length
  const progress = subgroups.length ? Math.round((reunitedCount / subgroups.length) * 100) : 0
  const remaining = formatRemaining(trip.simulated_time, trip.reunion.scheduled_time)

  return (
    <div className="space-y-5">
      {/* Reunion Deadline: the hero alert of this dashboard */}
      <div
        role="alert"
        className="relative overflow-hidden rounded-2xl bg-flame p-6 text-white shadow-lg ring-4 ring-flame/20 sm:p-10"
      >
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-white/85">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
              </span>
              Reunion deadline
            </span>
            <p className="mt-2 text-6xl font-black leading-none tracking-tight sm:text-7xl">
              {trip.reunion.scheduled_time}
            </p>
            {remaining && (
              <span className="mt-4 inline-block rounded-full bg-white px-4 py-1.5 text-base font-bold text-flame-dark">
                ⏱ {remaining}
              </span>
            )}
          </div>

          <div className="space-y-4 lg:max-w-sm lg:text-right">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-white/75">Meet at</span>
              <h2 className="text-2xl font-black text-white sm:text-3xl">{trip.reunion.reunion_point}</h2>
              <p className="text-sm text-white/85">{trip.reunion.address}</p>
            </div>
            <p className="text-sm text-white/85">
              Then: <strong className="text-white">{trip.reunion.next_fixed_activity}</strong> at{' '}
              {trip.reunion.next_activity_time}
            </p>
          </div>
        </div>

        {/* Progress */}
        <div className="mt-8 border-t border-white/25 pt-5">
          <div className="mb-2 flex items-center justify-between text-sm font-bold">
            <span>{reunitedCount} of {subgroups.length} subgroups reunited</span>
            <span>{progress}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full rounded-full bg-white transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          {isAllReunited && (
            <p className="mt-3 text-sm font-bold">✓ Everyone is back. Ready for the next group activity.</p>
          )}
        </div>
      </div>

      {/* Delay alert: who is late and how to reach them */}
      {delayedSubgroups.length > 0 && (
        <div className="rounded-xl border-2 border-flame bg-flame/10 p-4">
          <h3 className="text-sm font-bold uppercase tracking-wide text-flame-dark">🚨 Delayed</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-ink">
            {delayedSubgroups.map((g) => (
              <li key={g.subgroup_id} className="flex flex-wrap items-center gap-x-2">
                <strong>{g.name}</strong>
                <span className="text-ink/60">· call {g.leader.name}</span>
                <a href={`tel:${g.leader.phone}`} className="font-semibold text-flame-dark underline">
                  {g.leader.phone}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Per-subgroup status + quick actions */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {subgroups.map((group) => {
          const isReunited = group.status === 'Reunited'
          const isDelayed = group.status === 'Delayed'
          const isReturning = group.status === 'Returning'

          return (
            <div
              key={group.subgroup_id}
              className={`rounded-xl border bg-white p-4 shadow-xs ${
                isDelayed ? 'border-flame/50 ring-1 ring-flame/30' : isReunited ? 'border-sage/40' : 'border-navy/10'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onInspectSubgroup(group.subgroup_id)}
                  className="flex items-center gap-2 text-left hover:underline"
                  title="Show on map"
                >
                  <span className="text-xl" aria-hidden="true">{group.icon}</span>
                  <span className="text-sm font-bold text-navy">{group.name}</span>
                </button>
                <Badge variant={statusVariant[group.status]} className="text-[10px] font-bold">
                  {group.status}
                </Badge>
              </div>

              <p className="mt-1 text-xs text-ink/60">
                {group.leader.name} · {group.traveller_ids.length} travellers
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-navy/10 pt-3">
                <Button
                  size="sm"
                  variant={isReturning ? 'secondary' : 'ghost'}
                  onClick={() => onUpdateStatus(group.subgroup_id, 'Returning')}
                  className="h-auto px-2 py-1 text-[11px]"
                  disabled={isReturning}
                >
                  Returning
                </Button>
                <Button
                  size="sm"
                  variant={isReunited ? 'secondary' : 'ghost'}
                  onClick={() => onUpdateStatus(group.subgroup_id, 'Reunited')}
                  className="h-auto px-2 py-1 text-[11px]"
                  disabled={isReunited}
                >
                  Reunited ✓
                </Button>
                <Button
                  size="sm"
                  variant={isDelayed ? 'danger' : 'ghost'}
                  onClick={() => onUpdateStatus(group.subgroup_id, 'Delayed')}
                  className="h-auto px-2 py-1 text-[11px]"
                  disabled={isDelayed}
                >
                  Delayed
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
