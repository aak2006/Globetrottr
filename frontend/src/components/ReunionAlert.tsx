import type { ControlledDivergenceTrip } from '../types/divergence'
import { formatRemaining } from '../lib/reunionTime'
import { cn } from '../lib/cn'

interface ReunionAlertProps {
  trip: ControlledDivergenceTrip
  /** Optional heading, defaults to "Next regrouping" (traveller wording). */
  label?: string
  className?: string
}

/** Flame reunion card for traveller pages. Same data and colour as the coordinator dashboard. */
export default function ReunionAlert({ trip, label = 'Next regrouping', className }: ReunionAlertProps) {
  const remaining = formatRemaining(trip.simulated_time, trip.reunion.scheduled_time)

  return (
    <section
      role="alert"
      className={cn('rounded-2xl bg-flame p-6 text-white shadow-lg ring-4 ring-flame/20 sm:p-8', className)}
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
