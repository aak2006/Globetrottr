import type {
  ApprovalTrip,
  GeneratedItineraryOption,
  ApprovalActivity,
} from '../types/approval'

// Master repository of realistic activities in Munnar
export const MASTER_MUNNAR_ACTIVITIES: Record<string, ApprovalActivity> = {
  ACT_TEA_MUSEUM: {
    activity_id: 'ACT_TEA_MUSEUM',
    name: 'KDHP Tea Museum & Factory Tour',
    description: 'Immersive exploration of Munnar’s colonial tea legacy, processing machinery demonstration, and guided artisan black tea tasting.',
    location: 'KDHP Tea Museum, Nullatanni, Munnar',
    duration: 120,
    category: 'culture',
    is_fixed: true,
    start_time: '09:30',
    end_time: '11:30',
  },
  ACT_MATTUPETTY_DAM: {
    activity_id: 'ACT_MATTUPETTY_DAM',
    name: 'Mattupetty Dam & Speedboat Cruise',
    description: 'Peaceful boat ride across the calm reservoir surrounded by rolling tea gardens, with panoramic views of the Western Ghats.',
    location: 'Mattupetty Dam Reservoir, Munnar',
    duration: 90,
    category: 'sightseeing',
    is_fixed: false,
    start_time: '13:00',
    end_time: '14:30',
  },
  ACT_ECHO_POINT_WALK: {
    activity_id: 'ACT_ECHO_POINT_WALK',
    name: 'Echo Point Lakeside Stroll & Photography',
    description: 'Scenic lakeside stroll along the natural acoustic reservoir with misty mountain backdrops and tea stalls.',
    location: 'Echo Point, Munnar-Top Station Highway',
    duration: 60,
    category: 'nature',
    is_fixed: false,
    start_time: '15:00',
    end_time: '16:00',
  },
  ACT_ECHO_POINT_TREK: {
    activity_id: 'ACT_ECHO_POINT_TREK',
    name: 'Echo Point to Top Valley Trail Trek',
    description: 'Brisk 5km uphill hiking expedition through shola forests and tea terraces overlooking the Kundala lake basin.',
    location: 'Echo Point Trekking Trailhead, Munnar',
    duration: 120,
    category: 'adventure',
    is_fixed: false,
    start_time: '15:00',
    end_time: '17:00',
  },
  ACT_WELCOME_DINNER: {
    activity_id: 'ACT_WELCOME_DINNER',
    name: 'Traditional Kerala Welcome Banquet',
    description: 'Curated group dinner serving authentic Malabar and Travancore specialities with local cultural music.',
    location: 'The Silver Spoons Heritage Dining, Munnar Town',
    duration: 90,
    category: 'culinary',
    is_fixed: true,
    start_time: '19:30',
    end_time: '21:00',
  },
  ACT_ERAVIKULAM_NP: {
    activity_id: 'ACT_ERAVIKULAM_NP',
    name: 'Eravikulam National Park Wildlife Safari',
    description: 'Guided eco-bus excursion to Rajamalai to observe the endangered Nilgiri Tahr and high-altitude montane grassland flora.',
    location: 'Rajamalai, Eravikulam National Park, Munnar',
    duration: 180,
    category: 'nature',
    is_fixed: true,
    start_time: '08:30',
    end_time: '11:30',
  },
  ACT_LAKKAD_TEA_WALK: {
    activity_id: 'ACT_LAKKAD_TEA_WALK',
    name: 'Lockhart Tea Estate Canopy Walk',
    description: 'Gentle, relaxing walk along manicured estate rows with breathtaking viewpoints across Lockhart Gap valley.',
    location: 'Lockhart Estate, Devikulam, Munnar',
    duration: 75,
    category: 'relaxation',
    is_fixed: false,
    start_time: '13:30',
    end_time: '14:45',
  },
  ACT_TOP_STATION: {
    activity_id: 'ACT_TOP_STATION',
    name: 'Top Station Ridge Overlook & Cloud Deck',
    description: 'Highest point in the valley on the Kerala-Tamil Nadu border offering majestic panoramic views above sea clouds.',
    location: 'Top Station, Kannan Devan Hills',
    duration: 105,
    category: 'sightseeing',
    is_fixed: false,
    start_time: '13:00',
    end_time: '14:45',
  },
  ACT_JEEP_SAFARI: {
    activity_id: 'ACT_JEEP_SAFARI',
    name: 'Kolukkumalai 4x4 Off-Road Jeep Safari',
    description: 'Adrenaline-packed 4x4 expedition over rugged mountain tracks reaching the world’s highest organic tea plantation (7,900 ft).',
    location: 'Kolukkumalai Trailhead, Suryanelli',
    duration: 180,
    category: 'adventure',
    is_fixed: false,
    start_time: '13:00',
    end_time: '16:00',
  },
  ACT_SPICE_MARKET: {
    activity_id: 'ACT_SPICE_MARKET',
    name: 'Old Munnar Spice Market & Handicrafts Bazaar',
    description: 'Free time to discover fresh cardamom, cloves, cinnamon, handmade chocolates, and aromatic oils from local hill-tribe cooperatives.',
    location: 'Old Bazaar Road, Munnar Central',
    duration: 75,
    category: 'culture',
    is_fixed: false,
    start_time: '16:45',
    end_time: '18:00',
  },
  ACT_ATTUKAD_HIKE: {
    activity_id: 'ACT_ATTUKAD_HIKE',
    name: 'Attukad Waterfalls Gorge Hike',
    description: 'Invigorating descent through dense foliage and wooden suspension footbridges to the thundering tiered waterfalls.',
    location: 'Attukad Waterfalls, Pallivasal',
    duration: 105,
    category: 'adventure',
    is_fixed: false,
    start_time: '09:00',
    end_time: '10:45',
  },
  ACT_POTHAMEDU_SUNSET: {
    activity_id: 'ACT_POTHAMEDU_SUNSET',
    name: 'Pothamedu Sunset Vista & Chai Session',
    description: 'Golden hour vantage point overlooking Muthirapuzha river and endless tea ridges, accompanied by hot spiced Cardamom tea.',
    location: 'Pothamedu Viewpoint, Munnar',
    duration: 60,
    category: 'relaxation',
    is_fixed: false,
    start_time: '17:00',
    end_time: '18:00',
  },
  ACT_FAREWELL_BANQUET: {
    activity_id: 'ACT_FAREWELL_BANQUET',
    name: 'Campfire Gathering & Grand Farewell Dinner',
    description: 'Evening outdoor bonfire celebration, traveller reflection circle, and chef-curated barbecue dinner under starlit skies.',
    location: 'Resort Amphitheatre Lawn, Munnar',
    duration: 120,
    category: 'culinary',
    is_fixed: true,
    start_time: '19:00',
    end_time: '21:00',
  },
}

export const mockTripData: ApprovalTrip = {
  trip_id: 'TRIP001',
  title: 'Munnar Group Trip',
  destination: 'Munnar',
  status: 'In Review',
  traveller_count: 18,
  start_date: '2026-12-04',
  end_date: '2026-12-06',
  days: [
    {
      day_number: 1,
      activities: [
        MASTER_MUNNAR_ACTIVITIES.ACT_TEA_MUSEUM,
        MASTER_MUNNAR_ACTIVITIES.ACT_MATTUPETTY_DAM,
        MASTER_MUNNAR_ACTIVITIES.ACT_WELCOME_DINNER,
      ],
    },
    {
      day_number: 2,
      activities: [
        MASTER_MUNNAR_ACTIVITIES.ACT_ERAVIKULAM_NP,
        MASTER_MUNNAR_ACTIVITIES.ACT_TOP_STATION,
        MASTER_MUNNAR_ACTIVITIES.ACT_SPICE_MARKET,
      ],
    },
    {
      day_number: 3,
      activities: [
        MASTER_MUNNAR_ACTIVITIES.ACT_POTHAMEDU_SUNSET,
        MASTER_MUNNAR_ACTIVITIES.ACT_FAREWELL_BANQUET,
      ],
    },
  ],
}

export const initialMockOptions: GeneratedItineraryOption[] = [
  {
    option_id: 'TRIP001_relaxed',
    trip_id: 'TRIP001',
    style: 'relaxed',
    status: 'pending_approval',
    summary:
      'A slower-paced travel experience with fewer activities, generous rest periods, leisurely scenic strolls, and peaceful tea tastings.',
    days: [
      {
        day_number: 1,
        activities: [
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_TEA_MUSEUM, start_time: '10:00', end_time: '12:00' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_MATTUPETTY_DAM, start_time: '14:00', end_time: '15:30' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_WELCOME_DINNER, start_time: '19:30', end_time: '21:00' },
        ],
      },
      {
        day_number: 2,
        activities: [
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_ERAVIKULAM_NP, start_time: '09:30', end_time: '12:30' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_LAKKAD_TEA_WALK, start_time: '14:30', end_time: '15:45' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_SPICE_MARKET, start_time: '16:30', end_time: '17:45' },
        ],
      },
      {
        day_number: 3,
        activities: [
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_POTHAMEDU_SUNSET, start_time: '16:30', end_time: '17:30' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_FAREWELL_BANQUET, start_time: '19:00', end_time: '21:00' },
        ],
      },
    ],
  },
  {
    option_id: 'TRIP001_balanced',
    trip_id: 'TRIP001',
    style: 'balanced',
    status: 'pending_approval',
    summary:
      'A harmonious combination of Munnar’s iconic sightseeing, comfortable nature discovery, moderate outdoor walks, and evening group dining.',
    days: [
      {
        day_number: 1,
        activities: [
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_TEA_MUSEUM, start_time: '09:30', end_time: '11:30' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_MATTUPETTY_DAM, start_time: '13:00', end_time: '14:30' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_ECHO_POINT_WALK, start_time: '15:15', end_time: '16:15' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_WELCOME_DINNER, start_time: '19:30', end_time: '21:00' },
        ],
      },
      {
        day_number: 2,
        activities: [
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_ERAVIKULAM_NP, start_time: '08:30', end_time: '11:30' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_TOP_STATION, start_time: '13:00', end_time: '14:45' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_SPICE_MARKET, start_time: '16:30', end_time: '17:45' },
        ],
      },
      {
        day_number: 3,
        activities: [
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_LAKKAD_TEA_WALK, start_time: '10:00', end_time: '11:15' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_POTHAMEDU_SUNSET, start_time: '16:45', end_time: '17:45' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_FAREWELL_BANQUET, start_time: '19:00', end_time: '21:00' },
        ],
      },
    ],
  },
  {
    option_id: 'TRIP001_adventure',
    trip_id: 'TRIP001',
    style: 'adventure',
    status: 'pending_approval',
    summary:
      'A high-energy itinerary packed with rugged off-road mountain safaris, national park wildlife treks, waterfall gorge hikes, and cliff-edge trails.',
    days: [
      {
        day_number: 1,
        activities: [
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_TEA_MUSEUM, start_time: '09:00', end_time: '11:00' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_MATTUPETTY_DAM, start_time: '12:30', end_time: '14:00' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_ECHO_POINT_TREK, start_time: '14:45', end_time: '16:45' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_WELCOME_DINNER, start_time: '19:30', end_time: '21:00' },
        ],
      },
      {
        day_number: 2,
        activities: [
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_ERAVIKULAM_NP, start_time: '08:00', end_time: '11:00' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_JEEP_SAFARI, start_time: '12:30', end_time: '15:30' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_TOP_STATION, start_time: '16:00', end_time: '17:45' },
        ],
      },
      {
        day_number: 3,
        activities: [
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_ATTUKAD_HIKE, start_time: '09:00', end_time: '10:45' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_SPICE_MARKET, start_time: '15:00', end_time: '16:15' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_POTHAMEDU_SUNSET, start_time: '16:45', end_time: '17:45' },
          { ...MASTER_MUNNAR_ACTIVITIES.ACT_FAREWELL_BANQUET, start_time: '19:00', end_time: '21:00' },
        ],
      },
    ],
  },
]
