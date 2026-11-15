import Dexie, { type Table } from 'dexie'
import { api, ApiClientError } from './api'
import { getActiveTravellerId, getActiveTripId } from './travellerSession'

export interface OfflineItineraryActivity {
  activity_id: string
  name: string
  description: string
  start_time: string | null
  end_time: string | null
  location_name: string
  latitude: number | null
  longitude: number | null
  is_fixed: boolean
}

export interface OfflineItineraryDay {
  day_number: number | null
  title: string
  activities: OfflineItineraryActivity[]
}

export interface OfflineMeetingPoint {
  reunion_point: string
  scheduled_time: string
  scheduled_at_iso?: string
  ends_at_iso?: string
  address: string
  lat: number | null
  lng: number | null
  source?: string
}

export interface OfflineLeaderContact {
  subgroup_id: string
  subgroup_name: string
  name: string
  role: string
  phone: string | null
}

export interface OfflineCoordinatorContact {
  coordinator_id: string
  name: string
  role: string
  phone: string | null
}

export interface OfflineSubgroupInfo {
  subgroup_id: string
  name: string
  category: string
  status: string
  activity_name: string
  location_name: string
  leader: {
    name: string | null
    role: string
    phone: string | null
  }
}

export interface OfflineNotificationItem {
  notification_id: string
  title: string
  message: string
  category: string
  priority: string
  created_at: string | null
}

export interface OfflineTripSummary {
  trip_id: string
  title: string
  destination: string
  start_date: string | null
  end_date: string | null
  total_days: number
  current_day: number | null
  status: string
  timezone: string
}

export interface OfflinePackPayload {
  traveller: {
    traveller_id: string
    name: string
    email: string | null
  }
  trip: OfflineTripSummary | null
  reunion: OfflineMeetingPoint | null
  recommendation: {
    has_preferences: boolean
    has_approved_options: boolean
    recommended_style: string | null
    match_score: number | null
    recommended_option_id: string | null
    status_message: string | null
  }
  itinerary_days: OfflineItineraryDay[]
  subgroup: OfflineSubgroupInfo | null
  group_leaders: OfflineLeaderContact[]
  coordinators: OfflineCoordinatorContact[]
  notifications: OfflineNotificationItem[]
  signal_coverage: {
    available: boolean
    message: string
  }
  version_hash: string
}

export interface OfflinePack {
  cache_key: string
  traveller_id: string
  trip_id: string
  saved_at: string
  size_bytes: number
  version_hash: string
  trip: OfflineTripSummary
  reunion: OfflineMeetingPoint | null
  itinerary_days: OfflineItineraryDay[]
  subgroup: OfflineSubgroupInfo | null
  leaders: OfflineLeaderContact[]
  coordinators: OfflineCoordinatorContact[]
  notifications: OfflineNotificationItem[]
  signal_coverage: {
    available: boolean
    message: string
  }
}

export type OfflinePackStatus =
  | 'not_downloaded'
  | 'downloading'
  | 'ready_offline'
  | 'update_available'
  | 'syncing'
  | 'sync_failed'

export class OfflineStorageError extends Error {
  code: 'quota_exceeded' | 'corrupted_cache' | 'offline' | 'no_active_trip' | 'auth_error' | 'sync_failed'

  constructor(
    message: string,
    code: OfflineStorageError['code'],
  ) {
    super(message)
    this.name = 'OfflineStorageError'
    this.code = code
  }
}

class GlobetrottrOfflineDB extends Dexie {
  packs!: Table<OfflinePack, string>

  constructor() {
    super('GlobetrottrOfflineDB')
    this.version(1).stores({
      packs: 'cache_key, traveller_id, trip_id, saved_at',
    })
  }
}

const offlineDb = new GlobetrottrOfflineDB()
const LEGACY_KEY = 'globetrottr_offline_pack'
const SCOPED_KEY_PREFIX = 'globetrottr_offline_pack_v2'

export function buildCacheKey(travellerId: string, tripId?: string | null): string {
  return `${travellerId}::${tripId || 'active'}`
}

function getScopedStorageKey(travellerId: string, tripId?: string | null): string {
  return `${SCOPED_KEY_PREFIX}:${buildCacheKey(travellerId, tripId)}`
}

export function isValidOfflinePack(candidate: unknown): candidate is OfflinePack {
  if (!candidate || typeof candidate !== 'object') return false
  const p = candidate as Record<string, unknown>
  if (typeof p.saved_at !== 'string' || Number.isNaN(Date.parse(p.saved_at))) return false
  if (typeof p.size_bytes !== 'number' || !Number.isFinite(p.size_bytes) || p.size_bytes <= 0) return false
  if (typeof p.traveller_id !== 'string' || !p.traveller_id) return false
  if (!p.trip || typeof p.trip !== 'object') return false
  const trip = p.trip as Record<string, unknown>
  if (typeof trip.trip_id !== 'string' || typeof trip.title !== 'string') return false
  if (!Array.isArray(p.itinerary_days)) return false
  if (!Array.isArray(p.leaders)) return false
  if (!Array.isArray(p.coordinators)) return false
  return true
}

/**
 * Synchronous read for lightweight status badges (Profile, TravellerDashboard).
 * Scoped to the current traveller & active trip so another traveller's cache never leaks.
 */
export function readOfflinePack(
  travellerId?: string,
  tripId?: string | null,
): OfflinePack | null {
  const tid = travellerId || getActiveTravellerId()
  const activeTripId = tripId !== undefined ? tripId : getActiveTripId()
  try {
    // Clean up any legacy unscoped mock pack from older builds
    localStorage.removeItem(LEGACY_KEY)
    const keysToTry = [
      getScopedStorageKey(tid, activeTripId),
      ...(activeTripId ? [getScopedStorageKey(tid, null)] : []),
    ]
    for (const key of keysToTry) {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw)
      if (isValidOfflinePack(parsed) && parsed.traveller_id === tid) {
        return parsed
      }
    }
    return null
  } catch {
    return null
  }
}

export async function readOfflinePackAsync(
  travellerId: string,
  tripId?: string | null,
): Promise<{ pack: OfflinePack | null; corrupted: boolean }> {
  const keysToTry = [
    buildCacheKey(travellerId, tripId),
    ...(tripId ? [buildCacheKey(travellerId, null)] : []),
  ]
  try {
    for (const key of keysToTry) {
      const row = await offlineDb.packs.get(key)
      if (row !== undefined) {
        if (isValidOfflinePack(row) && row.traveller_id === travellerId) {
          return { pack: row, corrupted: false }
        }
        // Corrupted IndexedDB entry detected — quarantine/delete it and report
        await offlineDb.packs.delete(key).catch(() => {})
        return { pack: null, corrupted: true }
      }
    }
  } catch {
    // IndexedDB unavailable; fall back to scoped localStorage mirror
  }

  try {
    const raw =
      localStorage.getItem(getScopedStorageKey(travellerId, tripId)) ??
      (tripId ? localStorage.getItem(getScopedStorageKey(travellerId, null)) : null)
    if (!raw) return { pack: null, corrupted: false }
    const parsed = JSON.parse(raw)
    if (isValidOfflinePack(parsed) && parsed.traveller_id === travellerId) {
      return { pack: parsed, corrupted: false }
    }
    localStorage.removeItem(getScopedStorageKey(travellerId, tripId))
    return { pack: null, corrupted: true }
  } catch {
    return { pack: null, corrupted: true }
  }
}

export async function fetchLatestOfflinePack(
  travellerId: string,
  tripId?: string | null,
): Promise<OfflinePackPayload> {
  const query = tripId ? `?trip_id=${encodeURIComponent(tripId)}` : ''
  return api.get<OfflinePackPayload>(
    `/travellers/${encodeURIComponent(travellerId)}/offline-pack${query}`,
  )
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const name = (err as { name?: string }).name || ''
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED'
}

/**
 * Fetch latest authorised trip pack from backend, validate it, calculate exact
 * byte size, and persist atomically to IndexedDB (Dexie) + scoped localStorage mirror.
 * Never deletes an existing valid pack before the new pack is retrieved and validated.
 */
export async function syncOfflinePack(
  travellerId?: string,
  tripId?: string | null,
): Promise<OfflinePack> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new OfflineStorageError(
      'You are currently offline. Synchronisation requires an internet connection; your previously saved offline data remains available.',
      'offline',
    )
  }

  const tid = travellerId || getActiveTravellerId()
  const activeTripId = tripId !== undefined ? tripId : getActiveTripId()

  let remote: OfflinePackPayload
  try {
    remote = await fetchLatestOfflinePack(tid, activeTripId)
  } catch (err) {
    if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
      throw new OfflineStorageError(
        'Your session has expired or you are not authorised for this trip. Please sign in again.',
        'auth_error',
      )
    }
    throw new OfflineStorageError(
      err instanceof Error ? err.message : 'Unable to reach the server to sync your offline pack.',
      'sync_failed',
    )
  }

  if (!remote.trip) {
    throw new OfflineStorageError(
      'No active trip is currently assigned to your account.',
      'no_active_trip',
    )
  }

  const cacheKey = buildCacheKey(tid, remote.trip.trip_id)
  const pack: OfflinePack = {
    cache_key: cacheKey,
    traveller_id: tid,
    trip_id: remote.trip.trip_id,
    saved_at: new Date().toISOString(),
    size_bytes: 0,
    version_hash: remote.version_hash,
    trip: remote.trip,
    reunion: remote.reunion,
    itinerary_days: remote.itinerary_days || [],
    subgroup: remote.subgroup,
    leaders: remote.group_leaders || [],
    coordinators: remote.coordinators || [],
    notifications: remote.notifications || [],
    signal_coverage: remote.signal_coverage || {
      available: false,
      message: 'Signal coverage information is currently unavailable.',
    },
  }
  pack.size_bytes = new Blob([JSON.stringify(pack)]).size

  if (!isValidOfflinePack(pack)) {
    throw new OfflineStorageError('Received invalid offline pack data from server.', 'sync_failed')
  }

  try {
    await offlineDb.packs.put(pack)
    // Also store under active-trip key if trip_id wasn't fixed beforehand
    const fallbackKey = buildCacheKey(tid, null)
    if (fallbackKey !== cacheKey) {
      await offlineDb.packs.put({ ...pack, cache_key: fallbackKey })
    }
  } catch (err) {
    if (isQuotaExceededError(err)) {
      throw new OfflineStorageError(
        'Device storage quota exceeded. Free up browser storage and try again.',
        'quota_exceeded',
      )
    }
  }

  try {
    const serialized = JSON.stringify(pack)
    localStorage.setItem(getScopedStorageKey(tid, remote.trip.trip_id), serialized)
    localStorage.setItem(getScopedStorageKey(tid, null), serialized)
  } catch (err) {
    if (isQuotaExceededError(err)) {
      throw new OfflineStorageError(
        'Device storage quota exceeded. Free up browser storage and try again.',
        'quota_exceeded',
      )
    }
  }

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
