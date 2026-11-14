import { divergenceService } from '../services/divergenceService'
import { mockTravellerTrip } from '../mocks/travellerOptionsMockData'
import { demoCoordinators } from '../mocks/demoContacts'
import type { CoordinatorContact } from '../mocks/demoContacts'
import type { ControlledDivergenceTrip, DivergenceSubgroup } from '../types/divergence'
import type { TravellerTripDetails } from '../types/travellerOptions'

/**
 * Offline pack: the essentials a traveller needs with no signal.
 * Owned by the frontend/PWA team. Stored in localStorage (survives restarts, unlike sessionStorage).
 * Next steps for PWA: move to IndexedDB (Dexie is installed) and add a service worker for the app shell.
 */
const KEY = 'globetrottr_offline_pack'

export interface OfflinePack {
  saved_at: string
  trip: TravellerTripDetails
  reunion: ControlledDivergenceTrip['reunion']
  leaders: Pick<DivergenceSubgroup, 'subgroup_id' | 'name' | 'leader'>[]
  coordinators: CoordinatorContact[]
  /** Size of the stored pack in bytes */
  size_bytes: number
}

export function readOfflinePack(): OfflinePack | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as OfflinePack) : null
  } catch {
    return null
  }
}

/** Fetch the latest shared data and store it on the device. Throws if storage is unavailable. */
export async function syncOfflinePack(): Promise<OfflinePack> {
  const state = await divergenceService.getDashboardData()
  const pack: OfflinePack = {
    saved_at: new Date().toISOString(),
    trip: mockTravellerTrip,
    reunion: state.trip.reunion,
    leaders: state.subgroups.map((g) => ({ subgroup_id: g.subgroup_id, name: g.name, leader: g.leader })),
    coordinators: demoCoordinators,
    size_bytes: 0,
  }
  // Measure once, then store the measured size inside the pack (the number itself adds a few bytes)
  pack.size_bytes = new Blob([JSON.stringify(pack)]).size
  localStorage.setItem(KEY, JSON.stringify(pack))
  return pack
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatSavedAt(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'unknown time'
  const mins = Math.round((Date.now() - d.getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}
