import type {
  ControlledDivergenceTrip,
  DivergenceTraveller,
  DivergenceSubgroup,
  DivergenceTimelineEvent,
  DivergenceNotification,
} from '../types/divergence'

export const initialDivergenceTrip: ControlledDivergenceTrip = {
  trip_id: 'TRIP001',
  title: 'Munnar Group Getaway',
  destination: 'Munnar',
  current_day: 2,
  current_date: 'Saturday, Dec 5, 2026',
  simulated_time: '11:45 AM',
  total_travellers: 18,
  starting_point: {
    name: 'Munnar Town Central Plaza',
    address: 'Central Junction, Munnar Town, Kerala',
    lat: 10.0889,
    lng: 77.0595,
    description: 'Starting assembly point where divergence commenced.',
  },
  reunion: {
    reunion_point: 'Hotel Silver Spoons Central Lawn',
    address: 'Nullatanni Road, Munnar Central, Kerala 685612',
    scheduled_time: '12:30 PM',
    next_fixed_activity: 'Traditional Kerala Grand Feast & Group Debrief',
    next_activity_time: '01:00 PM',
    lat: 10.0872,
    lng: 77.0608,
  },
}

export const initialTravellers: DivergenceTraveller[] = [
  // Adventure Group (6 travellers)
  {
    traveller_id: 'TRV_001',
    name: 'Aarav Sharma',
    phone: '+91 98450 11223',
    emergency_contact: '+91 98450 99887',
    subgroup_id: 'SUB_ADV',
  },
  {
    traveller_id: 'TRV_002',
    name: 'Kavya Nair',
    phone: '+91 98450 22334',
    emergency_contact: '+91 98450 88776',
    subgroup_id: 'SUB_ADV',
  },
  {
    traveller_id: 'TRV_003',
    name: 'Rohan Deshmukh',
    phone: '+91 98450 33445',
    emergency_contact: '+91 98450 77665',
    subgroup_id: 'SUB_ADV',
  },
  {
    traveller_id: 'TRV_004',
    name: 'Aditi Sundaram',
    phone: '+91 98450 44556',
    emergency_contact: '+91 98450 66554',
    subgroup_id: 'SUB_ADV',
  },
  {
    traveller_id: 'TRV_005',
    name: 'Vikram Patel',
    phone: '+91 98450 55667',
    emergency_contact: '+91 98450 55443',
    subgroup_id: 'SUB_ADV',
  },
  {
    traveller_id: 'TRV_006',
    name: 'Tanvi Joshi',
    phone: '+91 98450 66778',
    emergency_contact: '+91 98450 44332',
    subgroup_id: 'SUB_ADV',
  },

  // Sightseeing Group (7 travellers)
  {
    traveller_id: 'TRV_007',
    name: 'Priya Iyer',
    phone: '+91 98450 77889',
    emergency_contact: '+91 98450 33221',
    subgroup_id: 'SUB_SIGHT',
  },
  {
    traveller_id: 'TRV_008',
    name: 'Nikhil Menon',
    phone: '+91 98450 88990',
    emergency_contact: '+91 98450 22110',
    subgroup_id: 'SUB_SIGHT',
  },
  {
    traveller_id: 'TRV_009',
    name: 'Ananya Roy',
    phone: '+91 98450 99001',
    emergency_contact: '+91 98450 11009',
    subgroup_id: 'SUB_SIGHT',
  },
  {
    traveller_id: 'TRV_010',
    name: 'Deepak Varma',
    phone: '+91 98450 00112',
    emergency_contact: '+91 98450 00998',
    subgroup_id: 'SUB_SIGHT',
  },
  {
    traveller_id: 'TRV_011',
    name: 'Meenakshi Sundaram',
    phone: '+91 98450 11224',
    emergency_contact: '+91 98450 99886',
    subgroup_id: 'SUB_SIGHT',
  },
  {
    traveller_id: 'TRV_012',
    name: 'Siddharth Rao',
    phone: '+91 98450 22335',
    emergency_contact: '+91 98450 88775',
    subgroup_id: 'SUB_SIGHT',
  },
  {
    traveller_id: 'TRV_013',
    name: 'Divya Nambiar',
    phone: '+91 98450 33446',
    emergency_contact: '+91 98450 77664',
    subgroup_id: 'SUB_SIGHT',
  },

  // Relaxation Group (5 travellers)
  {
    traveller_id: 'TRV_014',
    name: 'Rahul Verma',
    phone: '+91 98450 44557',
    emergency_contact: '+91 98450 66553',
    subgroup_id: 'SUB_RELAX',
  },
  {
    traveller_id: 'TRV_015',
    name: 'Sunita Chawla',
    phone: '+91 98450 55668',
    emergency_contact: '+91 98450 55442',
    subgroup_id: 'SUB_RELAX',
  },
  {
    traveller_id: 'TRV_016',
    name: 'Gaurav Khanna',
    phone: '+91 98450 66779',
    emergency_contact: '+91 98450 44331',
    subgroup_id: 'SUB_RELAX',
  },
  {
    traveller_id: 'TRV_017',
    name: 'Maya Krishnan',
    phone: '+91 98450 77880',
    emergency_contact: '+91 98450 33220',
    subgroup_id: 'SUB_RELAX',
  },
  {
    traveller_id: 'TRV_018',
    name: 'Harish Pillai',
    phone: '+91 98450 88991',
    emergency_contact: '+91 98450 22119',
    subgroup_id: 'SUB_RELAX',
  },
]

export const initialSubgroups: DivergenceSubgroup[] = [
  {
    subgroup_id: 'SUB_ADV',
    name: 'Adventure Group',
    category: 'adventure',
    leader: {
      name: 'Arun Kumar',
      role: 'Certified Trek Guide',
      phone: '+91 98451 00101',
    },
    traveller_ids: ['TRV_001', 'TRV_002', 'TRV_003', 'TRV_004', 'TRV_005', 'TRV_006'],
    activity: {
      name: 'Echo Point Ridge Trail Trek',
      description: '5km uphill trail navigating montane shola forest corridors and lake lookout ridges.',
      intensity: 'High',
    },
    location: {
      name: 'Echo Point Trailhead',
      address: 'Munnar-Top Station Highway, Munnar',
      lat: 10.1262,
      lng: 77.1469,
      description: 'Rugged hillside trail station.',
    },
    start_time: '10:30 AM',
    expected_completion_time: '12:00 PM',
    planned_return_time: '12:15 PM',
    status: 'Returning',
    color: '#d97706', // amber-600
    icon: '🧗',
  },
  {
    subgroup_id: 'SUB_SIGHT',
    name: 'Sightseeing Group',
    category: 'sightseeing',
    leader: {
      name: 'Meera Ramachandran',
      role: 'Cultural Host & Coordinator',
      phone: '+91 98451 00202',
    },
    traveller_ids: ['TRV_007', 'TRV_008', 'TRV_009', 'TRV_010', 'TRV_011', 'TRV_012', 'TRV_013'],
    activity: {
      name: 'KDHP Tea Museum & Artisan Spice Market',
      description: 'Heritage machinery tour followed by artisan tea tasting and heritage market walk.',
      intensity: 'Moderate',
    },
    location: {
      name: 'KDHP Tea Museum & Old Bazaar',
      address: 'Nullatanni Estate, Munnar Town',
      lat: 10.0905,
      lng: 77.0628,
      description: 'Colonial tea factory and central spice market.',
    },
    start_time: '10:30 AM',
    expected_completion_time: '12:00 PM',
    planned_return_time: '12:15 PM',
    status: 'Reunited',
    color: '#124076', // brand-500
    icon: '📸',
  },
  {
    subgroup_id: 'SUB_RELAX',
    name: 'Relaxation Group',
    category: 'relaxation',
    leader: {
      name: 'Sneha Pillai',
      role: 'Wellness & Hospitality Host',
      phone: '+91 98451 00303',
    },
    traveller_ids: ['TRV_014', 'TRV_015', 'TRV_016', 'TRV_017', 'TRV_018'],
    activity: {
      name: 'Lockhart Estate Canopy Stroll & Chai Lounge',
      description: 'Gentle manicured garden walks and cardamom tea sampling on scenic valley terrace.',
      intensity: 'Low',
    },
    location: {
      name: 'Lockhart Tea Estate Lounge',
      address: 'Devikulam Road, Munnar',
      lat: 10.045,
      lng: 77.095,
      description: 'Tranquil garden estate terrace.',
    },
    start_time: '10:30 AM',
    expected_completion_time: '12:00 PM',
    planned_return_time: '12:15 PM',
    status: 'Reunited',
    color: '#059669', // emerald-600
    icon: '☕',
  },
]

export const initialTimelineEvents: DivergenceTimelineEvent[] = [
  {
    event_id: 'EV_001',
    time: '10:00 AM',
    title: 'Main Group Assembly',
    description: 'Entire group of 18 travellers assembled at Munnar Central Plaza for divergence briefing.',
    status: 'completed',
  },
  {
    event_id: 'EV_002',
    time: '10:15 AM',
    title: 'Controlled Divergence Commences',
    description: 'Group separated into Adventure, Sightseeing, and Relaxation subgroups under designated leaders.',
    status: 'completed',
  },
  {
    event_id: 'EV_003',
    time: '10:30 AM',
    title: 'Subgroup Activities Begin',
    description: 'Each subgroup arrived at their respective locations and commenced timed activities.',
    status: 'completed',
  },
  {
    event_id: 'EV_004',
    time: '12:00 PM',
    title: 'Divergence Window Concludes – Return Transit',
    description: 'Activities wrap up. All subgroups depart their activity sites and travel toward Silver Spoons Lawn.',
    status: 'in_progress',
  },
  {
    event_id: 'EV_005',
    time: '12:30 PM',
    title: 'Reunion Deadline',
    description: 'All 3 subgroups must be assembled and checked in at Hotel Silver Spoons Central Lawn.',
    status: 'upcoming',
    is_deadline: true,
  },
  {
    event_id: 'EV_006',
    time: '01:00 PM',
    title: 'Next Fixed Group Milestone',
    description: 'Traditional Kerala Grand Feast & afternoon group itinerary briefing.',
    status: 'upcoming',
  },
]

export const initialNotifications: DivergenceNotification[] = [
  {
    id: 'NOTIF_001',
    timestamp: '11:42 AM',
    title: 'Sightseeing Group Reunited',
    message: 'Leader Meera reported all 7 members arrived safely at Silver Spoons Central Lawn.',
    priority: 'normal',
    subgroup_id: 'SUB_SIGHT',
  },
  {
    id: 'NOTIF_002',
    timestamp: '11:38 AM',
    title: 'Relaxation Group Reunited',
    message: 'Leader Sneha confirmed all 5 members have returned and are seated in the lounge.',
    priority: 'normal',
    subgroup_id: 'SUB_RELAX',
  },
  {
    id: 'NOTIF_003',
    timestamp: '11:30 AM',
    title: 'Adventure Group En Route',
    message: 'Leader Arun reports transit van departed Echo Point trailhead. ETA: 12:15 PM.',
    priority: 'normal',
    subgroup_id: 'SUB_ADV',
  },
  {
    id: 'NOTIF_004',
    timestamp: '11:15 AM',
    title: 'Reunion Countdown Active',
    message: 'Scheduled reunion deadline is 12:30 PM (45 minutes remaining).',
    priority: 'important',
  },
]
