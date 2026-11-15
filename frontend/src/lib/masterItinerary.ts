import type { MasterActivity } from '../types'

// For demos: lets you skip the file upload.
export const SAMPLE_ACTIVITIES: MasterActivity[] = [
  { activity_id: 'M001', name: 'Tea Museum', description: 'Explore the history of tea production.', location: { name: 'Tea Museum, Munnar', latitude: 10.0955, longitude: 77.0507 }, duration_minutes: 90, category: 'sightseeing', intensity: 'low', is_fixed: true },
  { activity_id: 'M002', name: 'Tea Garden Visit', description: 'Walk through scenic tea plantations.', location: { name: 'Munnar Tea Gardens', latitude: 10.0879, longitude: 77.064 }, duration_minutes: 60, category: 'nature', intensity: 'medium' },
  { activity_id: 'M003', name: 'Munnar Town Exploration', description: 'Explore the local town and markets.', location: { name: 'Munnar Town', latitude: 10.0889, longitude: 77.0595 }, duration_minutes: 60, category: 'local_exploration', intensity: 'low' },
  { activity_id: 'M004', name: 'Echo Point Trek', description: 'Forest trek to the echo viewpoint.', location: { name: 'Echo Point', latitude: null, longitude: null }, duration_minutes: 120, category: 'adventure', intensity: 'high' },
]

export function validateMasterActivities(list: Partial<MasterActivity>[]): string[] {
  const errors: string[] = []
  const seen = new Set<string>()
  if (list.length === 0) {
    return ['At least one activity is required.']
  }
  list.forEach((raw, i) => {
    const a = (raw ?? {}) as Partial<MasterActivity>
    const at = `Activity ${i + 1}${a.name ? ` (${a.name})` : ''}`
    if (!a.activity_id?.trim()) errors.push(`${at}: missing activity_id`)
    else if (seen.has(a.activity_id.trim())) errors.push(`${at}: duplicate activity_id ${a.activity_id}`)
    else seen.add(a.activity_id.trim())
    if (!a.name?.trim()) errors.push(`${at}: missing name`)
    if (
      a.duration_minutes != null &&
      (!Number.isInteger(a.duration_minutes) || a.duration_minutes < 1)
    ) {
      errors.push(`${at}: duration_minutes must be a positive whole number when provided`)
    }
    if (a.location) {
      const { latitude: lat, longitude: lng } = a.location
      if (lat != null && (typeof lat !== 'number' || lat < -90 || lat > 90)) {
        errors.push(`${at}: latitude must be a number from -90 to 90, or null`)
      }
      if (lng != null && (typeof lng !== 'number' || lng < -180 || lng > 180)) {
        errors.push(`${at}: longitude must be a number from -180 to 180, or null`)
      }
    }
  })
  return errors
}

/** Accepts a bare array, { activities }, or a whole sample_input.json (uses master_itinerary.activities). */
export function parseMasterItinerary(text: string): { activities: MasterActivity[]; errors: string[] } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { activities: [], errors: ['This file is not valid JSON.'] }
  }
  const root = (data ?? {}) as { master_itinerary?: { activities?: unknown }; activities?: unknown }
  const list = Array.isArray(data) ? data : (root.master_itinerary?.activities ?? root.activities)
  if (!Array.isArray(list) || list.length === 0) {
    return { activities: [], errors: ['No activities found. Expected a list, or { "activities": [...] }.'] }
  }

  const errors = validateMasterActivities(list as Partial<MasterActivity>[])
  return { activities: errors.length ? [] : (list as MasterActivity[]), errors }
}