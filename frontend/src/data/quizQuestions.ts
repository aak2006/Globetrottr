import type { QuizStepConfig } from '../types/preferenceQuiz'

export const QUIZ_STEPS: QuizStepConfig[] = [
  {
    stepNumber: 1,
    title: 'Travel Personality',
    heading: 'What kind of traveller are you?',
    description: "Let's understand what makes a trip enjoyable for you.",
    icon: '🧭',
    questions: [
      {
        id: 'travel_personality',
        questionText: 'Which travel experience sounds most exciting to you?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'landmarks',
            label: 'Exploring famous attractions and landmarks',
            description: 'Must-see iconic monuments, viewpoints, and signature sites.',
            icon: '🏛️',
          },
          {
            value: 'adventure',
            label: 'Trying thrilling adventures and outdoor activities',
            description: 'Treks, off-roading, safaris, and high-energy experiences.',
            icon: '🧗',
          },
          {
            value: 'relaxation',
            label: 'Relaxing and enjoying peaceful surroundings',
            description: 'Serene nature, tranquil viewpoints, and unhurried days.',
            icon: '☕',
          },
          {
            value: 'culture',
            label: 'Experiencing local culture, food and traditions',
            description: 'Heritage walks, regional cuisine, markets, and local life.',
            icon: '🍜',
          },
        ],
      },
      {
        id: 'holiday_style',
        questionText: 'What does your ideal holiday look like?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'packed',
            label: 'A packed schedule with lots of places to explore',
            description: 'Maximized itinerary covering as many sights as possible.',
            icon: '⚡',
          },
          {
            value: 'balanced',
            label: 'A balanced mix of activities and relaxation',
            description: 'Exciting sightseeing paired with comfortable downtime.',
            icon: '⚖️',
          },
          {
            value: 'slow_paced',
            label: 'A slow-paced holiday with plenty of free time',
            description: 'Gentle mornings, leisurely strolls, and no rushed schedules.',
            icon: '🌿',
          },
        ],
      },
    ],
  },
  {
    stepNumber: 2,
    title: 'Activity Interests',
    heading: 'What do you enjoy doing?',
    description: 'Which activities are your top priorities? (Select all that apply)',
    icon: '🎯',
    questions: [
      {
        id: 'interests',
        questionText: 'Select your preferred travel activities:',
        helperText: 'You can choose multiple interests to help us blend varied experiences.',
        type: 'multiple',
        required: true,
        options: [
          {
            value: 'sightseeing',
            label: 'Sightseeing',
            description: 'Iconic viewpoints and scenic landscapes',
            icon: '📸',
          },
          {
            value: 'adventure',
            label: 'Adventure activities',
            description: 'Off-road safaris, zip-lines, and thrilling sports',
            icon: '🧗',
          },
          {
            value: 'nature',
            label: 'Nature and wildlife',
            description: 'National parks, tea gardens, and wildlife reserves',
            icon: '🌲',
          },
          {
            value: 'food',
            label: 'Food and local cuisine',
            description: 'Traditional tasting sessions and regional food trails',
            icon: '🍲',
          },
          {
            value: 'shopping',
            label: 'Shopping',
            description: 'Local hill-station spices, tea, and handmade crafts',
            icon: '🛍️',
          },
          {
            value: 'culture',
            label: 'Cultural experiences',
            description: 'Museums, factory tours, and heritage stories',
            icon: '🎭',
          },
          {
            value: 'photography',
            label: 'Photography',
            description: 'Golden hour vantage points and dramatic vistas',
            icon: '🌅',
          },
          {
            value: 'relaxation',
            label: 'Beaches and relaxation',
            description: 'Lakeside strolls, mist viewing, and tea gardens',
            icon: '🧘',
          },
          {
            value: 'trekking',
            label: 'Trekking and hiking',
            description: 'Ridge trails, shola forest paths, and mountain peaks',
            icon: '🥾',
          },
        ],
      },
    ],
  },
  {
    stepNumber: 3,
    title: 'Travel Pace',
    heading: 'How do you like to explore?',
    description: 'Help us calibrate the tempo, start times, and daily free-time allocation.',
    icon: '⏳',
    questions: [
      {
        id: 'travel_pace',
        questionText: 'What travel pace suits you best?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'slow',
            label: 'Slow – fewer activities and more breaks',
            description: 'Unrushed visits with generous resting intervals.',
            icon: '🐢',
          },
          {
            value: 'moderate',
            label: 'Moderate – a comfortable mix of activities and rest',
            description: 'Steady rhythm with time to soak in every location.',
            icon: '🚶',
          },
          {
            value: 'fast',
            label: 'Fast – multiple activities throughout the day',
            description: 'High momentum maximizing daytime exploration.',
            icon: '🚀',
          },
        ],
      },
      {
        id: 'preferred_start_time',
        questionText: 'How early are you comfortable starting your day?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'early_morning',
            label: 'Early morning (6:30 – 7:30 AM)',
            description: 'Catch misty sunrises and beat park queues.',
            icon: '🌅',
          },
          {
            value: 'morning_8_9',
            label: 'Around 8–9 AM',
            description: 'Comfortable breakfast before heading out.',
            icon: '☀️',
          },
          {
            value: 'late_morning',
            label: 'Late morning (after 9:30 AM)',
            description: 'Sleep in and take relaxed mornings.',
            icon: '☕',
          },
          {
            value: 'no_preference',
            label: 'No preference',
            description: 'Flexible depending on what the day offers.',
            icon: '✨',
          },
        ],
      },
      {
        id: 'free_time_preference',
        questionText: 'How much free time would you prefer?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'very_little',
            label: 'Very little free time; I want to explore more',
            description: 'Keep the group engaged throughout the trip.',
            icon: '🗺️',
          },
          {
            value: 'some',
            label: 'Some free time between activities',
            description: 'Short breaks to browse, sip tea, or unwind independently.',
            icon: '🥪',
          },
          {
            value: 'plenty',
            label: 'Plenty of free time to relax',
            description: 'Spacious afternoons or early evenings left open.',
            icon: '📖',
          },
        ],
      },
    ],
  },
  {
    stepNumber: 4,
    title: 'Comfort Preferences',
    heading: "Let's make your journey comfortable.",
    description: 'We adapt activity intensities and travel legs to match your comfort level.',
    icon: '🛋️',
    questions: [
      {
        id: 'walking_comfort',
        questionText: 'How comfortable are you with walking?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'low',
            label: 'Low – prefer minimal walking',
            description: 'Flat surfaces, close vehicle drops, short paved strolls.',
            icon: '👟',
          },
          {
            value: 'moderate',
            label: 'Moderate – comfortable with regular walking',
            description: 'Occasional stairs, garden pathways, 1-2 km walks.',
            icon: '🚶‍♂️',
          },
          {
            value: 'high',
            label: 'High – comfortable with long walks and hikes',
            description: 'Steep hill slopes, nature trails, uphill treks.',
            icon: '🧗‍♂️',
          },
        ],
      },
      {
        id: 'journey_comfort',
        questionText: 'How do you feel about long journeys between destinations?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'short_distances',
            label: 'Prefer shorter travel distances',
            description: 'Minimize bumpy hill roads and lengthy van transit.',
            icon: '🚐',
          },
          {
            value: 'moderate_distances',
            label: 'Comfortable with moderate travel distances',
            description: '1 to 2 hours between scenic waypoints is great.',
            icon: '🛣️',
          },
          {
            value: 'long_distances_fine',
            label: 'Long journeys are fine',
            description: 'Willing to drive further for remote viewpoints & safaris.',
            icon: '🌄',
          },
        ],
      },
      {
        id: 'activity_intensity',
        questionText: 'What is your preferred activity intensity?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'low',
            label: 'Low intensity',
            description: 'Scenic boat cruises, tea tasting, and gentle viewpoints.',
            icon: '🧘',
          },
          {
            value: 'moderate',
            label: 'Moderate intensity',
            description: 'Walking tours, garden strolls, and national park exploration.',
            icon: '🏞️',
          },
          {
            value: 'high',
            label: 'High intensity',
            description: 'Rigorous off-road jeeps, rock scrambles, and peak hikes.',
            icon: '🔥',
          },
        ],
      },
    ],
  },
  {
    stepNumber: 5,
    title: 'Group Travel Preferences',
    heading: 'How do you like travelling with a group?',
    description:
      'These preferences power our Controlled Divergence feature, allowing groups to branch into custom sub-activities before reuniting smoothly.',
    icon: '👥',
    questions: [
      {
        id: 'group_preference',
        questionText:
          'Would you prefer staying with the entire group throughout the trip or exploring separately sometimes?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'stay_together',
            label: 'Stay together throughout the trip',
            description: 'Enjoy the shared group camaraderie at every stop.',
            icon: '🤝',
          },
          {
            value: 'small_groups',
            label: 'Occasionally explore in smaller groups',
            description: 'Branch off for 1–2 hours based on shared sub-interests.',
            icon: '🔀',
          },
          {
            value: 'independent',
            label: 'Prefer flexibility to explore independently',
            description: 'Freedom to wander at your own pace before group meals.',
            icon: '🧭',
          },
        ],
      },
      {
        id: 'preferred_group_activity',
        questionText: 'If the group temporarily splits into different activities, what would you prefer?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'sightseeing_group',
            label: 'Sightseeing group',
            description: 'Visit iconic photo spots, viewpoints, and monuments.',
            icon: '📸',
          },
          {
            value: 'adventure_group',
            label: 'Adventure group',
            description: 'Join the hiking, trekking, or off-roading subgroup.',
            icon: '🧗',
          },
          {
            value: 'relaxation_group',
            label: 'Relaxation group',
            description: 'Lakeside cafe, tea lounge, or peaceful garden terrace.',
            icon: '☕',
          },
          {
            value: 'no_preference',
            label: 'No preference',
            description: 'Happy to go with wherever the group energy flows.',
            icon: '🌈',
          },
        ],
      },
      {
        id: 'reunion_importance',
        questionText: 'How important is it for everyone to reunite at a common meeting point?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'very_important',
            label: 'Very important',
            description: 'Fixed rendezvous times & shared dinners are essential.',
            icon: '📍',
          },
          {
            value: 'somewhat_important',
            label: 'Somewhat important',
            description: 'Reuniting once or twice daily works well.',
            icon: '⏰',
          },
          {
            value: 'not_important',
            label: 'Not particularly important',
            description: 'Casual, flexible rendezvous as long as transit is coordinated.',
            icon: '💬',
          },
        ],
      },
    ],
  },
  {
    stepNumber: 6,
    title: 'Final Preferences',
    heading: 'Almost there!',
    description: 'Tell us your core priority and any specific activities you prefer to skip.',
    icon: '✨',
    questions: [
      {
        id: 'top_priority',
        questionText: 'What matters most to you during a trip?',
        type: 'single',
        required: true,
        options: [
          {
            value: 'comfort',
            label: 'Comfort',
            description: 'Relaxed pacing, good rest, and smooth transitions.',
            icon: '🛏️',
          },
          {
            value: 'adventure',
            label: 'Adventure',
            description: 'Memorable thrills, nature challenges, and active exploration.',
            icon: '🏔️',
          },
          {
            value: 'exploring_more',
            label: 'Exploring more places',
            description: 'Seeing the breadth of what the destination offers.',
            icon: '🗺️',
          },
          {
            value: 'flexibility',
            label: 'Flexibility',
            description: 'Room to adapt plans spontaneously during the day.',
            icon: '🎈',
          },
          {
            value: 'group_bonding',
            label: 'Group bonding',
            description: 'Creating shared memories with fellow travellers.',
            icon: '🎉',
          },
        ],
      },
      {
        id: 'activities_to_avoid',
        questionText: 'Any activities you would prefer to avoid?',
        helperText: 'Select any that apply, or type specific dislikes below.',
        type: 'multiple',
        required: false,
        allowCustomText: true,
        customTextPlaceholder: 'e.g. Steep cliff edges, spicy street food, narrow caves...',
        options: [
          {
            value: 'high_altitude_treks',
            label: 'High altitude treks or steep climbs',
            icon: '⛰️',
          },
          {
            value: 'strenuous_hiking',
            label: 'Long strenuous hikes (over 3 hours)',
            icon: '🥾',
          },
          {
            value: 'crowded_markets',
            label: 'Crowded bazaars & loud markets',
            icon: '🛒',
          },
          {
            value: 'water_activities',
            label: 'Deep water boating / speedboats',
            icon: '🚤',
          },
          {
            value: 'long_bus_rides',
            label: 'Long winding bus rides / motion-heavy transit',
            icon: '🚌',
          },
          {
            value: 'early_morning_wakeups',
            label: 'Early morning wakeups (before 7 AM)',
            icon: '⏰',
          },
        ],
      },
      {
        id: 'additional_notes',
        questionText: 'Is there anything else we should know about your travel preferences?',
        type: 'text',
        required: false,
        placeholder: 'Tell us about anything else that would make your trip enjoyable...',
        helperText: 'e.g. Dietary preferences, photography stops, favorite music, or travel habits.',
      },
    ],
  },
]
