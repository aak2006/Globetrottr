// The ONE entry point pages import mocks from. When the real API lands, swap each body for a fetch call.
import { endTime } from '../lib/trips'
import type { Activity, ApprovalStatus, Day, ItineraryOption, ItineraryStyle, MasterActivity, NewTripInput, Trip, TripSummary } from '../types'
import { munnarOptions, munnarTrip } from './munnar'
import { coorgTrip, hampiOptions, hampiTrip } from './otherTrips'

const trips: Trip[] = [munnarTrip, hampiTrip, coorgTrip]
let options: ItineraryOption[] = [...munnarOptions, ...hampiOptions]

const delay = <T,>(value: T, ms = 300) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))

// GET /trips does not exist yet (asked Aakanksha), so this is mock-only for now.
export const fetchTrips = () => delay(trips)
export const fetchTrip = (tripId: string) => delay(trips.find((t) => t.trip_id === tripId) ?? null)
export const fetchTripOptions = (tripId: string) => delay(options.filter((o) => o.trip_id === tripId))
export const fetchTripSummaries = (): Promise<TripSummary[]> =>
  delay(trips.map((trip) => ({ trip, options: options.filter((o) => o.trip_id === trip.trip_id) })))

const LEVEL = { low: 'easy', medium: 'moderate', high: 'strenuous' } as const

function toActivity(m: MasterActivity): Activity {
  return {
    activity_id: m.activity_id,
    name: m.name,
    description: m.description ?? '',
    location: m.location
      ? { name: m.location.name ?? null, latitude: m.location.latitude ?? null, longitude: m.location.longitude ?? null }
      : null,
    duration: m.duration_minutes ?? 0,
    category: m.category ?? 'sightseeing',
    is_fixed: m.is_fixed ?? false,
    is_optional: false,
    walking_level: LEVEL[m.intensity ?? 'low'],
    start_time: null,
    end_time: null,
  }
}

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// Real equivalent: POST /trips (shape not confirmed: see the question to Aakanksha).
export function createTrip(input: NewTripInput): Promise<Trip> {
  const n = input.duration_days
  const days: Day[] = Array.from({ length: n }, (_, i) => ({ day_number: i + 1, activities: [] }))
  input.activities.forEach((m, i) => days[i % n].activities.push(toActivity(m)))
  const trip: Trip = {
    trip_id: `TRIP${String(trips.length + 1).padStart(3, '0')}`,
    title: input.title,
    destination: input.destination,
    days,
    ...(input.start_date && { start_date: input.start_date, end_date: addDays(input.start_date, n - 1) }),
    ...(input.group_size && { group_size: input.group_size }),
  }
  trips.push(trip)
  return delay(trip)
}

// Fake AI: fixed activities always stay; relaxed keeps easy ones, balanced adds moderate, adventure keeps all.
const MAX_LEVEL: Record<ItineraryStyle, number> = { relaxed: 0, balanced: 1, adventure: 2 }
const RANK = { easy: 0, moderate: 1, strenuous: 2 }
const SUMMARY: Record<ItineraryStyle, string> = {
  relaxed: 'A comfortable pace with fewer activities and plenty of breaks.',
  balanced: 'A mix of sightseeing and light activity with some free time.',
  adventure: 'For active travellers who want the full programme.',
}

// Real equivalent: POST /trips/{id}/generate (returns all three options).
export function generateOptions(tripId: string): Promise<ItineraryOption[]> {
  const trip = trips.find((t) => t.trip_id === tripId)
  if (!trip) return Promise.reject(new Error('Trip not found'))
  const all = trip.days.flatMap((d) => d.activities)
  const made = (['relaxed', 'balanced', 'adventure'] as ItineraryStyle[]).map((style): ItineraryOption => {
    const chosen = all.filter((a) => a.is_fixed || RANK[a.walking_level] <= MAX_LEVEL[style])
    const buckets: Activity[][] = trip.days.map(() => [])
    chosen.forEach((a, i) => buckets[i % buckets.length].push(a))
    return {
      option_id: `${tripId}_${style}`,
      trip_id: tripId,
      style,
      status: 'pending_approval',
      summary: SUMMARY[style],
      days: buckets.map((acts, i) => {
        let t = 9 * 60
        return {
          day_number: i + 1,
          activities: acts.map((a) => {
            const start = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
            const dur = a.duration ?? 60
            t += dur + 30
            return { ...a, start_time: start, end_time: endTime(start, dur) }
          }),
        }
      }),
    }
  })
  options = [...options.filter((o) => o.trip_id !== tripId), ...made]
  return delay(made, 1200)
}

// Real equivalent: the edit endpoint, which does not exist yet.
export function saveOption(option: ItineraryOption): Promise<ItineraryOption> {
  options = options.map((o) => (o.option_id === option.option_id ? option : o))
  return delay(option)
}

// Real equivalent: PUT /trips/{id}/options/{option_id}/approve or /reject.
export function setOptionStatus(optionId: string, status: ApprovalStatus): Promise<ItineraryOption> {
  const found = options.find((o) => o.option_id === optionId)
  if (!found) return Promise.reject(new Error('Option not found'))
  const updated = { ...found, status }
  options = options.map((o) => (o.option_id === optionId ? updated : o))
  return delay(updated)
}