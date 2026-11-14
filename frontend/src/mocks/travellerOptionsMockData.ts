import type {
  ItineraryOptionDetails,
  TravellerTripDetails,
} from '../types/travellerOptions'
import { MASTER_MUNNAR_ACTIVITIES } from './munnarActivityLibrary'

export const mockTravellerTrip: TravellerTripDetails = {
  trip_id: 'TRIP001',
  title: 'Munnar Group Getaway',
  destination: 'Munnar',
  total_days: 3,
  start_date: '2026-12-04',
  end_date: '2026-12-06',
  group_size: 18,
  intro_message: 'Choose the travel experience that suits you best.',
}

export const mockTravellerOptions: ItineraryOptionDetails[] = [
  {
    option_id: 'TRIP001_relaxed',
    trip_id: 'TRIP001',
    style: 'relaxed',
    status: 'pending_approval',
    title: 'Relaxed Itinerary',
    tagline: 'Unhurried comfort & scenic tranquility',
    summary:
      'A slower-paced travel experience featuring late morning starts, gentle plantation strolls, peaceful reservoir boat cruises, and generous free time to unwind.',
    walking_intensity: 'Low',
    travel_pace_label: 'Slow & Restful',
    free_time_label: 'Spacious (3+ hours daily)',
    daily_activity_count: '~2–3 activities / day',
    highlights: [
      'KDHP Tea Museum & Artisan Black Tea Tasting',
      'Mattupetty Lake Serene Speedboat Cruise',
      'Lockhart Estate Gentle Canopy Stroll',
      'Old Munnar Spice Market Browsing',
      'Pothamedu Sunset Vista & Chai Session',
    ],
    comparison_metrics: {
      travel_pace: 'Slow (Leisurely mornings, long breaks)',
      activity_intensity: 'Low (Flat terrain, minimal strain)',
      walking_level: 'Low (Short garden pathways & paved walks)',
      free_time: 'High (Plenty of open afternoon downtime)',
      sightseeing: 'Focused (Key landmark highlights)',
      adventure: 'Light (Scenic boat ride only)',
      relaxation: 'High (Plentiful rest & tea sessions)',
    },
    days: [
      {
        day_number: 1,
        activities: [
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_TEA_MUSEUM,
            start_time: '10:00',
            end_time: '12:00',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_MATTUPETTY_DAM,
            start_time: '14:00',
            end_time: '15:30',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_WELCOME_DINNER,
            start_time: '19:30',
            end_time: '21:00',
          },
        ],
      },
      {
        day_number: 2,
        activities: [
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_ERAVIKULAM_NP,
            start_time: '09:30',
            end_time: '12:30',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_LAKKAD_TEA_WALK,
            start_time: '14:30',
            end_time: '15:45',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_SPICE_MARKET,
            start_time: '16:30',
            end_time: '17:45',
          },
        ],
      },
      {
        day_number: 3,
        activities: [
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_POTHAMEDU_SUNSET,
            start_time: '16:30',
            end_time: '17:30',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_FAREWELL_BANQUET,
            start_time: '19:00',
            end_time: '21:00',
          },
        ],
      },
    ],
  },
  {
    option_id: 'TRIP001_balanced',
    trip_id: 'TRIP001',
    style: 'balanced',
    status: 'pending_approval',
    title: 'Balanced Itinerary',
    tagline: 'The perfect blend of sights, nature & rest',
    summary:
      'A well-rounded journey combining iconic Western Ghats viewpoints, tea factory history, moderate lakeside walks, and comfortable evenings with fellow travellers.',
    walking_intensity: 'Moderate',
    travel_pace_label: 'Moderate & Steady',
    free_time_label: 'Moderate (1.5–2 hours daily)',
    daily_activity_count: '~3–4 activities / day',
    highlights: [
      'KDHP Tea Museum & Factory Guided Tour',
      'Mattupetty Dam Reservoir & Echo Point Walk',
      'Eravikulam National Park Wildlife Safari',
      'Top Station Ridge Overlook & Cloud Deck',
      'Pothamedu Sunset Vista & Campfire Dinner',
    ],
    comparison_metrics: {
      travel_pace: 'Moderate (Balanced daytime schedule)',
      activity_intensity: 'Moderate (Steady walking & sightseeing)',
      walking_level: 'Moderate (Occasional stairs & trail paths)',
      free_time: 'Moderate (Short breaks between sights)',
      sightseeing: 'Extensive (Full circuit of Munnar highlights)',
      adventure: 'Moderate (Lakeside walks & park eco-bus)',
      relaxation: 'Moderate (Evenings left for group dinner & rest)',
    },
    days: [
      {
        day_number: 1,
        activities: [
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_TEA_MUSEUM,
            start_time: '09:30',
            end_time: '11:30',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_MATTUPETTY_DAM,
            start_time: '13:00',
            end_time: '14:30',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_ECHO_POINT_WALK,
            start_time: '15:15',
            end_time: '16:15',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_WELCOME_DINNER,
            start_time: '19:30',
            end_time: '21:00',
          },
        ],
      },
      {
        day_number: 2,
        activities: [
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_ERAVIKULAM_NP,
            start_time: '08:30',
            end_time: '11:30',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_TOP_STATION,
            start_time: '13:00',
            end_time: '14:45',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_SPICE_MARKET,
            start_time: '16:30',
            end_time: '17:45',
          },
        ],
      },
      {
        day_number: 3,
        activities: [
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_LAKKAD_TEA_WALK,
            start_time: '10:00',
            end_time: '11:15',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_POTHAMEDU_SUNSET,
            start_time: '16:45',
            end_time: '17:45',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_FAREWELL_BANQUET,
            start_time: '19:00',
            end_time: '21:00',
          },
        ],
      },
    ],
  },
  {
    option_id: 'TRIP001_adventure',
    trip_id: 'TRIP001',
    style: 'adventure',
    title: 'Adventure Itinerary',
    tagline: 'High-momentum thrills, treks & rugged exploration',
    status: 'pending_approval',
    summary:
      'An action-packed adventure designed for active travellers, featuring early morning safaris, off-road 4x4 mountain ascents, and waterfall gorge hikes.',
    walking_intensity: 'High',
    travel_pace_label: 'Fast & Action-Oriented',
    free_time_label: 'Focused (<1 hour daily)',
    daily_activity_count: '~4 activities / day',
    highlights: [
      'Kolukkumalai 4x4 Off-Road Jeep Mountain Safari',
      'Echo Point to Top Valley Trail Trek',
      'Attukad Waterfalls Gorge Hike & Footbridges',
      'Eravikulam National Park Early Bird Safari',
      'Top Station Cloud Deck & Campfire Barbecue',
    ],
    comparison_metrics: {
      travel_pace: 'Fast (Early wakeups, full day excitement)',
      activity_intensity: 'High (Elevated physical activity & trails)',
      walking_level: 'High (Steep hill climbs, shola forest treks)',
      free_time: 'Low (Packed full-day experiential schedule)',
      sightseeing: 'Extensive (High-altitude cliff viewpoints)',
      adventure: 'High (4x4 off-roading, gorge hiking & trekking)',
      relaxation: 'Low (Active until evening campfire gatherings)',
    },
    days: [
      {
        day_number: 1,
        activities: [
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_TEA_MUSEUM,
            start_time: '09:00',
            end_time: '11:00',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_MATTUPETTY_DAM,
            start_time: '12:30',
            end_time: '14:00',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_ECHO_POINT_TREK,
            start_time: '14:45',
            end_time: '16:45',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_WELCOME_DINNER,
            start_time: '19:30',
            end_time: '21:00',
          },
        ],
      },
      {
        day_number: 2,
        activities: [
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_ERAVIKULAM_NP,
            start_time: '08:00',
            end_time: '11:00',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_JEEP_SAFARI,
            start_time: '12:30',
            end_time: '15:30',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_TOP_STATION,
            start_time: '16:00',
            end_time: '17:45',
          },
        ],
      },
      {
        day_number: 3,
        activities: [
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_ATTUKAD_HIKE,
            start_time: '09:00',
            end_time: '10:45',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_SPICE_MARKET,
            start_time: '15:00',
            end_time: '16:15',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_POTHAMEDU_SUNSET,
            start_time: '16:45',
            end_time: '17:45',
          },
          {
            ...MASTER_MUNNAR_ACTIVITIES.ACT_FAREWELL_BANQUET,
            start_time: '19:00',
            end_time: '21:00',
          },
        ],
      },
    ],
  },
]
