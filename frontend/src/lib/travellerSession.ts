import type { User } from './authContext'

const TRAVELLER_ID_KEY = 'globetrottr_traveller_id'
const ACTIVE_TRIP_KEY = 'globetrottr_current_trip'
const AUTH_USER_KEY = 'globetrottr_user'

export function getActiveTravellerId(user?: User | null): string {
  if (user?.email) {
    return `TRV_${user.email.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
  }
  try {
    const rawUser = localStorage.getItem(AUTH_USER_KEY)
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as User
      if (parsed?.email) {
        return `TRV_${parsed.email.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
      }
    }
    const stored = localStorage.getItem(TRAVELLER_ID_KEY)
    if (stored) return stored
  } catch {
    /* ignore storage errors */
  }
  return 'TRV001'
}

export function getActiveTripId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_TRIP_KEY)
  } catch {
    return null
  }
}

export function setActiveTripId(tripId: string): void {
  try {
    localStorage.setItem(ACTIVE_TRIP_KEY, tripId)
  } catch {
    /* ignore storage errors */
  }
}
