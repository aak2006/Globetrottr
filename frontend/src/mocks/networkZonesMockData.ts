/**
 * MOCK: poor-network stretches on today's route.
 * Needs a real source (backend / data team): zone names, signal level, and travel time
 * from the group's current position. Until then the Offline page reads this object.
 */
export type SignalLevel = 'none' | 'weak'

export interface NetworkZone {
  zone_id: string
  name: string
  signal: SignalLevel
  /** Minutes until the group reaches this stretch on the planned route. */
  eta_minutes: number
  /** Roughly how long the group stays in the stretch. */
  duration_minutes: number
}

export const networkZones: NetworkZone[] = [
  { zone_id: 'NZ_01', name: 'Mattupetty Dam road', signal: 'none', eta_minutes: 18, duration_minutes: 20 },
  { zone_id: 'NZ_02', name: 'Echo Point ridge', signal: 'weak', eta_minutes: 27, duration_minutes: 15 },
  { zone_id: 'NZ_03', name: 'Top Station ghat section', signal: 'none', eta_minutes: 75, duration_minutes: 35 },
]

/** Alert window agreed for the Offline page. */
export const NETWORK_ALERT_WINDOW_MIN = 30
