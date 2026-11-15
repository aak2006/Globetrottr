import { endTime } from '../lib/trips'
import type { Activity, Day, ItineraryOption, ItineraryStyle, ApprovalStatus } from '../types'

type Overrides = Partial<Activity> & Pick<Activity, 'activity_id' | 'name' | 'start_time' | 'duration'>

/** Small factory so mock activities stay one line each. Times are "HH:MM"; end_time is computed. */
export function act(o: Overrides & { place: string; lat: number | null; lng: number | null }): Activity {
  const { place, lat, lng, ...rest } = o
  return {
    description: '',
    category: 'sightseeing',
    is_fixed: false,
    is_optional: false,
    walking_level: 'easy',
    end_time: rest.duration != null ? endTime(rest.start_time, rest.duration) : null,
    ...rest,
    location: { name: place, latitude: lat, longitude: lng },
  }
}

export const pickDays = (lookup: Record<string, Activity>, ids: string[][]): Day[] =>
  ids.map((day, i) => ({ day_number: i + 1, activities: day.map((id) => lookup[id]) }))

const summaries: Record<ItineraryStyle, string> = {
  relaxed: 'Suitable for travellers who prefer a comfortable pace.',
  balanced: 'A mix of sightseeing and light activity with some free time.',
  adventure: 'For active travellers who want treks and safaris.',
}

export function makeOptions(
  tripId: string,
  lookup: Record<string, Activity>,
  layouts: Record<ItineraryStyle, string[][]>,
  statuses: Record<ItineraryStyle, ApprovalStatus>,
): ItineraryOption[] {
  return (Object.keys(layouts) as ItineraryStyle[]).map((style) => ({
    option_id: `${tripId}_${style}`,
    trip_id: tripId,
    style,
    status: statuses[style],
    summary: summaries[style],
    days: pickDays(lookup, layouts[style]),
  }))
}