import type { Activity, Day, ItineraryOption, ItineraryStyle, Trip } from '../types'

// Coordinates are approximate, which is fine for mock data.
const A: Record<string, Activity> = {
  A1: { id: 'A1', name: 'Tea museum visit', type: 'fixed', category: 'sightseeing', start_time: '10:00', duration_minutes: 120, location: { name: 'Tea Museum, Munnar', lat: 10.0905, lng: 77.0628 }, walking_level: 'low', reunion_point: false, reunion_deadline: null },
  A2: { id: 'A2', name: 'Mattupetty Dam boating', type: 'flexible', category: 'relaxation', start_time: '13:30', duration_minutes: 90, location: { name: 'Mattupetty Dam', lat: 10.106, lng: 77.123 }, walking_level: 'low', reunion_point: false, reunion_deadline: null },
  A3: { id: 'A3', name: 'Echo Point trek', type: 'optional', category: 'adventure', start_time: '15:30', duration_minutes: 120, location: { name: 'Echo Point', lat: 10.1262, lng: 77.1469 }, walking_level: 'high', reunion_point: false, reunion_deadline: null },
  A4: { id: 'A4', name: 'Group dinner', type: 'fixed', category: 'relaxation', start_time: '19:30', duration_minutes: 90, location: { name: 'Hotel Restaurant, Munnar', lat: 10.0889, lng: 77.0595 }, walking_level: 'low', reunion_point: true, reunion_deadline: '19:30' },
  A5: { id: 'A5', name: 'Eravikulam National Park', type: 'fixed', category: 'sightseeing', start_time: '09:00', duration_minutes: 180, location: { name: 'Eravikulam NP', lat: 10.1995, lng: 77.0618 }, walking_level: 'moderate', reunion_point: false, reunion_deadline: null },
  A6: { id: 'A6', name: 'Top Station viewpoint', type: 'flexible', category: 'sightseeing', start_time: '13:00', duration_minutes: 90, location: { name: 'Top Station', lat: 10.0667, lng: 77.2333 }, walking_level: 'moderate', reunion_point: false, reunion_deadline: null },
  A7: { id: 'A7', name: 'Jeep safari', type: 'optional', category: 'adventure', start_time: '14:30', duration_minutes: 150, location: { name: 'Kolukkumalai', lat: 10.0714, lng: 77.214 }, walking_level: 'moderate', reunion_point: false, reunion_deadline: null },
  A8: { id: 'A8', name: 'Farewell tea', type: 'fixed', category: 'relaxation', start_time: '18:00', duration_minutes: 60, location: { name: 'Hotel Lawn, Munnar', lat: 10.0889, lng: 77.0595 }, walking_level: 'low', reunion_point: true, reunion_deadline: '18:00' },
}

const pick = (ids: string[][]): Day[] =>
  ids.map((day, i) => ({ day: i + 1, activities: day.map((id) => A[id]) }))

export const masterTrip: Trip = {
  trip_id: 'TRIP001',
  title: 'Munnar Escape',
  destination: 'Munnar',
  start_date: '2026-12-05',
  end_date: '2026-12-06',
  group_size: 20,
  days: pick([['A1', 'A2', 'A3', 'A4'], ['A5', 'A6', 'A7', 'A8']]),
}

// Fixed activities (A1, A4, A5, A8) appear in every option, as the backend validator will require.
const layouts: Record<ItineraryStyle, string[][]> = {
  relaxed: [['A1', 'A2', 'A4'], ['A5', 'A8']],
  balanced: [['A1', 'A2', 'A3', 'A4'], ['A5', 'A6', 'A8']],
  adventure: [['A1', 'A2', 'A3', 'A4'], ['A5', 'A6', 'A7', 'A8']],
}

const summaries: Record<ItineraryStyle, string> = {
  relaxed: 'Suitable for travellers who prefer a comfortable pace.',
  balanced: 'A mix of sightseeing and light activity with some free time.',
  adventure: 'For active travellers who want treks and safaris.',
}

export const mockOptions: ItineraryOption[] = (Object.keys(layouts) as ItineraryStyle[]).map((style, i) => ({
  id: `OPT00${i + 1}`,
  trip_id: 'TRIP001',
  style,
  status: 'pending_approval',
  summary: summaries[style],
  days: pick(layouts[style]),
}))