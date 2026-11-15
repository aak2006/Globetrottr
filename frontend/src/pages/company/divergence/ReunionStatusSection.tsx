import { useEffect, useState } from 'react'
import { Button, Badge } from '../../../components/ui'
import type {
  ControlledDivergenceReunion,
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

const statusVariant: Record<SubgroupStatus, 'success' | 'danger' | 'warning' | 'default'> = {
  Reunited: 'success',
  Delayed: 'danger',
  Returning: 'warning',
  Diverged: 'default',
  Together: 'default',
}

function computeReunionCountdown(reunion: ControlledDivergenceReunion, nowMs: number): string {
  if (reunion.status === 'cancelled') return 'Cancelled'
  if (!reunion.scheduled_at_iso) return 'Time unavailable'
  const startMs = Date.parse(reunion.scheduled_at_iso)
  if (Number.isNaN(startMs)) return 'Time unavailable'
  const endMs = reunion.ends_at_iso ? Date.parse(reunion.ends_at_iso) : NaN

  if (nowMs < startMs) {
    const diffMin = Math.ceil((startMs - nowMs) / 60_000)
    if (diffMin <= 1) return '< 1 min left'
    const h = Math.floor(diffMin / 60)
    const m = diffMin % 60
    return h > 0 ? `${h}h ${m}m left` : `${m} min left`
  }

  if (!Number.isNaN(endMs)) {
    if (nowMs <= endMs) return 'In progress'
    return 'Deadline passed'
  }
  return reunion.status === 'in_progress' ? 'In progress' : 'Deadline passed'
}

export default function ReunionStatusSection({
  trip,
  subgroups,
  onUpdateStatus,
  onInspectSubgroup,
}: ReunionStatusSectionProps) {
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!trip.reunion) return
    const timer = window.setInterval(() => setNowMs(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [trip.reunion])

  const reunitedCount = subgroups.filter((g) => g.status === 'Reunited').length
  const delayedSubgroups = subgroups.filter((g) => g.status === 'Delayed')
  const isAllReunited = subgroups.length > 0 && reunitedCount === subgroups.length
  const progress = subgroups.length > 0 ? Math.round((reunitedCount / subgroups.length) * 100) : 0
  const reunion = trip.reunion
  const remaining = reunion ? computeReunionCountdown(reunion, nowMs) : null

  return (
    <div className="space-y-5">
      {/* Reunion Deadline: hero card */}
      <div
        role="alert"
        className="relative overflow-hidden rounded-xl bg-flame p-6 text-white shadow-lg ring-4 ring-flame/20 sm:p-10"
      >
        {reunion ? (
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-white/85">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
                </span>
                Reunion deadline {reunion.timezone ? `(${reunion.timezone})` : ''}
              </span>
              <p className="mt-2 text-6xl font-black leading-none tracking-tight sm:text-7xl">
                {reunion.scheduled_time_display || reunion.scheduled_time}
              </p>
              {remaining && (
                <span className="mt-4 inline-block rounded-full bg-white px-4 py-1.5 text-base font-bold text-flame-dark">
                  ⏱ {remaining}
                </span>
              )}
              {reunion.status === 'cancelled' && reunion.cancellation_reason && (
                <p className="mt-3 text-sm font-medium text-white/90">{reunion.cancellation_reason}</p>
              )}
            </div>

            <div className="space-y-4 lg:max-w-sm lg:text-right">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-white/75">Meet at</span>
                <h2 className="text-2xl font-black text-white sm:text-3xl">
                  {reunion.meeting_point ?? reunion.reunion_point ?? 'Meeting location not configured'}
                </h2>
                {reunion.address && <p className="text-sm text-white/85">{reunion.address}</p>}
              </div>
              {reunion.next_activity && (
                <p className="text-sm text-white/85">
                  Then: <strong className="text-white">{reunion.next_activity}</strong>
                  {reunion.next_activity_time ? ` at ${reunion.next_activity_time}` : ''}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-widest text-white/85">
              Reunion deadline
            </span>
            <h2 className="text-2xl font-black text-white sm:text-3xl">No reunion deadline configured.</h2>
            <p className="text-sm text-white/85">
              Schedule dated activities or checkpoints on this trip&apos;s itinerary to track live reunion deadlines.
            </p>
          </div>
        )}

        {/* Progress */}
        <div className="mt-8 border-t border-white/25 pt-5">
          <div className="mb-2 flex items-center justify-between text-sm font-bold">
            <span>
              {reunitedCount} of {subgroups.length} subgroup{subgroups.length === 1 ? '' : 's'} reunited
            </span>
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

      {/* Delay alert */}
      {delayedSubgroups.length > 0 && (
        <div className="rounded-xl border-2 border-flame bg-flame/10 p-4">
          <h3 className="text-sm font-bold uppercase tracking-wide text-flame-dark">🚨 Delayed</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-ink">
            {delayedSubgroups.map((g) => (
              <li key={g.subgroup_id} className="flex flex-wrap items-center gap-x-2">
                <strong>{g.name}</strong>
                <span className="text-ink/60">
                  · {g.has_leader ? `call ${g.leader.name}` : 'Coordinator not assigned.'}
                </span>
                {g.leader.phone && (
                  <a href={`tel:${g.leader.phone}`} className="font-semibold text-flame-dark underline">
                    {g.leader.phone}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Per-subgroup quick status cards */}
      {subgroups.length === 0 ? (
        <div className="rounded-xl border border-navy/10 bg-white p-6 text-center text-sm text-ink/70">
          No subgroups have been configured for this trip yet.
        </div>
      ) : (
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
                  {group.leader.name} · {group.traveller_ids.length} traveller
                  {group.traveller_ids.length === 1 ? '' : 's'}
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
                    Reunited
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
      )}
    </div>
  )
}
