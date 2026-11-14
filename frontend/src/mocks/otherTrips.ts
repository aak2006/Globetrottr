import type { Trip } from '../types'
import { act, makeOptions, pickDays } from './builders'

// Two lighter trips so the dashboard has a draft and an approved example next to Munnar.

const H = {
  H1: act({ activity_id: 'H1', name: 'Virupaksha Temple', place: 'Virupaksha Temple, Hampi', lat: 15.3350, lng: 76.4600, start_time: '09:00', duration: 90, is_fixed: true }),
  H2: act({ activity_id: 'H2', name: 'Coracle ride', place: 'Tungabhadra River', lat: 15.3300, lng: 76.4700, start_time: '11:30', duration: 60, category: 'adventure' }),
  H3: act({ activity_id: 'H3', name: 'Matanga Hill sunrise', place: 'Matanga Hill', lat: 15.3380, lng: 76.4720, start_time: '05:45', duration: 120, is_optional: true, category: 'adventure', walking_level: 'strenuous' }),
  H4: act({ activity_id: 'H4', name: 'Vittala Temple', place: 'Vittala Temple, Hampi', lat: 15.3420, lng: 76.4750, start_time: '10:00', duration: 120, is_fixed: true, walking_level: 'moderate' }),
}

export const hampiTrip: Trip = {
  trip_id: 'TRIP002',
  title: 'Hampi Heritage Weekend',
  destination: 'Hampi',
  start_date: '2026-11-21',
  end_date: '2026-11-22',
  group_size: 14,
  days: pickDays(H, [['H1', 'H2', 'H3'], ['H4']]),
}

export const hampiOptions = makeOptions(
  'TRIP002',
  H,
  {
    relaxed: [['H1', 'H2'], ['H4']],
    balanced: [['H1', 'H2', 'H3'], ['H4']],
    adventure: [['H3', 'H1', 'H2'], ['H4']],
  },
  { relaxed: 'approved', balanced: 'approved', adventure: 'rejected' },
)

const C = {
  C1: act({ activity_id: 'C1', name: 'Abbey Falls', place: 'Abbey Falls, Coorg', lat: 12.4560, lng: 75.7230, start_time: '10:00', duration: 90, is_fixed: true }),
  C2: act({ activity_id: 'C2', name: 'Coffee plantation walk', place: 'Madikeri', lat: 12.4244, lng: 75.7382, start_time: '14:00', duration: 120, walking_level: 'moderate' }),
}

// No dates or group size on purpose: the unconfirmed fields must render fine when absent.
export const coorgTrip: Trip = {
  trip_id: 'TRIP003',
  title: 'Coorg Coffee Trail',
  destination: 'Coorg',
  days: pickDays(C, [['C1', 'C2']]),
}
