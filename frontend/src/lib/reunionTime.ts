/** "11:45 AM" -> minutes since midnight, or null if the format is unexpected. */
export function toMinutes(time: string): number | null {
  const m = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (!m) return null
  let h = Number(m[1]) % 12
  if (m[3].toUpperCase() === 'PM') h += 12
  return h * 60 + Number(m[2])
}

/** Time left between two clock times, e.g. "45 min left" / "1h 5m left" / "Deadline passed". */
export function formatRemaining(from: string, to: string): string | null {
  const a = toMinutes(from)
  const b = toMinutes(to)
  if (a === null || b === null) return null
  const diff = b - a
  if (diff <= 0) return 'Deadline passed'
  const h = Math.floor(diff / 60)
  const min = diff % 60
  return h > 0 ? `${h}h ${min}m left` : `${min} min left`
}
