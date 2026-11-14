import type { Trip } from '../types'
import { act, makeOptions, pickDays } from './builders'

// Coordinates are approximate. A7 has null coordinates and null times on purpose, to exercise the nullable fields.
const A = {
  A1: act({ activity_id: 'A1', name: 'Tea museum visit', description: 'Guided tour of the Kannan Devan tea museum.', place: 'Tea Museum, Munnar', lat: 10.0905, lng: 77.0628, start_time: '10:00', duration: 120, is_fixed: true }),
  A2: act({ activity_id: 'A2', name: 'Mattupetty Dam boating', description: 'Relaxed boat ride on the reservoir.', place: 'Mattupetty Dam', lat: 10.106, lng: 77.123, start_time: '13:30', duration: 90, category: 'relaxation' }),
  A3: act({ activity_id: 'A3', name: 'Echo Point trek', description: 'Short forest trek to the echo viewpoint.', place: 'Echo Point', lat: 10.1262, lng: 77.1469, start_time: '15:30', duration: 120, is_optional: true, category: 'adventure', walking_level: 'strenuous' }),
  A4: act({ activity_id: 'A4', name: 'Group dinner', description: 'Everyone regroups for dinner.', place: 'Hotel Restaurant, Munnar', lat: 10.0889, lng: 77.0595, start_time: '19:30', duration: 90, is_fixed: true, category: 'relaxation' }),
  A5: act({ activity_id: 'A5', name: 'Eravikulam National Park', description: 'Walk to see the Nilgiri tahr.', place: 'Eravikulam NP', lat: 10.1995, lng: 77.0618, start_time: '09:00', duration: 180, is_fixed: true, walking_level: 'moderate' }),
  A6: act({ activity_id: 'A6', name: 'Top Station viewpoint', description: 'Panoramic views over the valley.', place: 'Top Station', lat: 10.0667, lng: 77.2333, start_time: '13:00', duration: 90, walking_level: 'moderate' }),
  A7: act({ activity_id: 'A7', name: 'Jeep safari', description: 'Off-road jeep ride, route to be confirmed.', place: 'Kolukkumalai', lat: null, lng: null, start_time: null, duration: 150, is_optional: true, category: 'adventure', walking_level: 'moderate' }),
  A8: act({ activity_id: 'A8', name: 'Farewell tea', description: 'Closing tea on the hotel lawn.', place: 'Hotel Lawn, Munnar', lat: 10.0889, lng: 77.0595, start_time: '18:00', duration: 60, is_fixed: true, category: 'relaxation' }),
}

export const munnarTrip: Trip = {
  trip_id: 'TRIP001',
  title: 'Munnar Escape',
  destination: 'Munnar',
  start_date: '2026-12-05',
  end_date: '2026-12-06',
  group_size: 20,
  days: pickDays(A, [['A1', 'A2', 'A3', 'A4'], ['A5', 'A6', 'A7', 'A8']]),
}

// Fixed activities (A1, A4, A5, A8) appear in every option, as the backend validator will require.
export const munnarOptions = makeOptions(
  'TRIP001',
  A,
  {
    relaxed: [['A1', 'A2', 'A4'], ['A5', 'A8']],
    balanced: [['A1', 'A2', 'A3', 'A4'], ['A5', 'A6', 'A8']],
    adventure: [['A1', 'A2', 'A3', 'A4'], ['A5', 'A6', 'A7', 'A8']],
  },
  { relaxed: 'pending_approval', balanced: 'pending_approval', adventure: 'pending_approval' },
)
