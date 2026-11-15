import { useEffect, useState } from 'react'
import type { ControlledDivergenceTrip } from '../types/divergence'
import type { DashboardRegroupingInfo } from '../services/travellerDashboardService'
import { formatRemaining } from '../lib/reunionTime'
import { cn } from '../lib/cn'

interface ReunionAlertProps {
  trip?: ControlledDivergenceTrip
  regrouping?: DashboardRegroupingInfo | null
  /** Optional heading, defaults to "Next regrouping" (traveller wording). */
  label?: string
  className?: string
}

function computeLiveCountdown(regrouping: DashboardRegroupingInfo, nowMs: number): string {
  if (regrouping.status === 'cancelled') return 'Cancelled'
  const startMs = Date.parse(regrouping.scheduled_at_iso)
  if (Number.isNaN(startMs)) return 'Time unavailable'
  const endMs = regrouping.ends_at_iso ? Date.parse(regrouping.ends_at_iso) : NaN

  if (nowMs < startMs) {
    const diffMin = Math.ceil((startMs - nowMs) / 60_000)
    if (diffMin <= 1) return '< 1 min left'
    const h = Math.floor(diffMin / 60)
    const m = diffMin % 60
    return h > 0 ? `${h}h ${m}m left` : `${m} min left`
  }

  if (!Number.isNaN(endMs)) {
    if (nowMs <= endMs) return 'In progress'
    return 'Completed'
  }

  return regrouping.status === 'in_progress' ? 'In progress' : 'Started'
}

/** Flame reunion card for traveller pages. */
export default function ReunionAlert({
  trip,
  regrouping,
  label = 'Next regrouping',
  className,
}: ReunionAlertProps) {
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!regrouping) return
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [regrouping])

  if (regrouping !== undefined) {
    if (!regrouping) {
      return (
        <section
          aria-label={label}
          className={cn(
            'rounded-xl border border-flame/25 bg-flame/5 p-6 text-navy shadow-sm sm:p-8',
            className,
          )}
        >
          <p className="text-xs font-extrabold uppercase tracking-widest text-flame-dark">{label}</p>
          <p className="mt-2 text-lg font-semibold text-navy">No upcoming regrouping scheduled</p>
          <p className="mt-1 text-sm text-ink/70">
            Group checkpoints and meeting points will appear here once scheduled for today.
          </p>
        </section>
      )
    }

    const countdownText = computeLiveCountdown(regrouping, nowMs)
    const isCancelled = regrouping.status === 'cancelled'

    return (
      <section
        role="alert"
        className={cn(
          'rounded-xl bg-flame p-6 text-white shadow-lg ring-4 ring-flame/20 sm:p-8',
          isCancelled && 'bg-ink/80 ring-ink/20',
          className,
        )}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-white/85">
              {label} {regrouping.timezone ? `(${regrouping.timezone})` : ''}
            </p>
            <p className="mt-1 text-5xl font-black leading-none tracking-tight">
              {regrouping.scheduled_time_display}
            </p>
            {regrouping.activity_name && (
              <p className="mt-2 text-base font-semibold text-white">{regrouping.activity_name}</p>
            )}
            <p className="mt-1 text-base text-white/90">
              📍 {regrouping.meeting_point ?? 'Meeting point not yet announced'}
            </p>
            {regrouping.next_activity && (
              <p className="mt-1 text-sm text-white/80">
                Then: {regrouping.next_activity}
                {regrouping.next_activity_time ? ` at ${regrouping.next_activity_time}` : ''}
              </p>
            )}
            {isCancelled && regrouping.cancellation_reason && (
              <p className="mt-2 text-sm text-white/90">{regrouping.cancellation_reason}</p>
            )}
          </div>
          <span className="self-start rounded-full bg-white px-4 py-1.5 text-base font-bold text-flame-dark sm:self-center">
            ⏱ {countdownText}
          </span>
        </div>
      </section>
    )
  }

  if (!trip || !trip.reunion) return null
  const remaining = formatRemaining(trip.simulated_time || '', trip.reunion.scheduled_time || '')

  return (
    <section
      role="alert"
      className={cn('rounded-xl bg-flame p-6 text-white shadow-lg ring-4 ring-flame/20 sm:p-8', className)}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-white/85">{label}</p>
          <p className="mt-1 text-5xl font-black leading-none tracking-tight">{trip.reunion.scheduled_time}</p>
          <p className="mt-3 text-base text-white/90">📍 {trip.reunion.reunion_point}</p>
          <p className="mt-1 text-sm text-white/80">
            Then: {trip.reunion.next_fixed_activity} at {trip.reunion.next_activity_time}
          </p>
        </div>
        {remaining && (
          <span className="self-start rounded-full bg-white px-4 py-1.5 text-base font-bold text-flame-dark sm:self-center">
            ⏱ {remaining}
          </span>
        )}
      </div>
    </section>
  )
}
