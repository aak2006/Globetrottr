import type { Activity, ActivityKind, ApprovalStatus, ItineraryOption, TripStatus } from '../types'

/** fixed -> fixed, optional -> optional, neither -> flexible. Fixed wins if both are set (shouldn't happen). */
export function getActivityKind(a: Pick<Activity, 'is_fixed' | 'is_optional'>): ActivityKind {
  if (a.is_fixed) return 'fixed'
  if (a.is_optional) return 'optional'
  return 'flexible'
}

/**
 * Dashboard status, derived from the options:
 * no options -> draft; any option waiting -> generated; none waiting and one approved -> approved.
 * 'published' can't be derived yet (no field for it), so it is never returned here.
 */
export function deriveTripStatus(options: ItineraryOption[]): TripStatus {
  if (options.length === 0) return 'draft'
  const count = (s: ApprovalStatus) => options.filter((o) => o.status === s).length
  if (count('pending_approval') === 0 && count('approved') > 0) return 'approved'
  return 'generated'
}

/** "2026-12-05" -> "5 Dec 2026". Returns null when absent or invalid. */
export function formatDate(iso?: string): string | null {
  if (!iso) return null
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateRange(start?: string, end?: string): string | null {
  const s = formatDate(start)
  const e = formatDate(end)
  if (s && e) return `${s} – ${e}`
  return s ?? e
}
/** "09:30" + 90 -> "11:00". Null in, null out. */
export function endTime(start: string | null, minutes: number): string | null {
  if (!start) return null
  const [h, m] = start.split(':').map(Number)
  const total = h * 60 + m + minutes
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** "local_exploration" -> "Local exploration" */
export function prettify(s: string): string {
  const t = s.replace(/_/g, ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}