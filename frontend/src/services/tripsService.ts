import { api } from '../lib/api'
import type {
  Activity,
  ApprovalStatus,
  Day,
  ItineraryOption,
  MasterActivity,
  NewTripInput,
  Trip,
  TripSummary,
} from '../types'

interface BackendTripListItem {
  trip_id: string
  title: string
  destination: string
  day_count: number
  option_counts: {
    pending_approval: number
    approved: number
    rejected: number
  }
  traveller_count: number
  start_date?: string | null
  group_size?: number | null
}

interface BackendTripDetail extends Trip {
  traveller_ids?: string[]
}

interface BackendGenerateResponse {
  message?: string
  trip_id?: string
  options?: ItineraryOption[]
}

const LEVEL = { low: 'easy', medium: 'moderate', high: 'strenuous' } as const

function toBackendActivity(m: MasterActivity): Activity {
  return {
    activity_id: m.activity_id,
    name: m.name,
    description: m.description ?? '',
    location: {
      name: m.location.name,
      latitude: m.location.latitude ?? null,
      longitude: m.location.longitude ?? null,
    },
    duration: m.duration_minutes,
    category: m.category ?? 'sightseeing',
    interest_tags: m.interest_tags ?? [],
    is_fixed: m.is_fixed ?? false,
    is_optional: false,
    walking_level: LEVEL[m.intensity ?? 'low'],
    start_time: null,
    end_time: null,
  }
}

export const tripsService = {
  async listTrips(): Promise<BackendTripListItem[]> {
    return api.get<BackendTripListItem[]>('/trips')
  },

  async fetchTrip(tripId: string): Promise<BackendTripDetail> {
    return api.get<BackendTripDetail>(`/trips/${encodeURIComponent(tripId)}`)
  },

  async fetchTripOptions(tripId: string): Promise<ItineraryOption[]> {
    return api.get<ItineraryOption[]>(`/trips/${encodeURIComponent(tripId)}/options`)
  },

  async fetchTripSummaries(): Promise<TripSummary[]> {
    const list = await this.listTrips()
    return Promise.all(
      list.map(async (item) => {
        const [trip, options] = await Promise.all([
          this.fetchTrip(item.trip_id),
          this.fetchTripOptions(item.trip_id).catch(() => [] as ItineraryOption[]),
        ])
        return { trip, options }
      }),
    )
  },

  async createTrip(input: NewTripInput): Promise<Trip> {
    const n = input.duration_days
    const days: Day[] = Array.from({ length: n }, (_, i) => ({
      day_number: i + 1,
      activities: [],
    }))
    input.activities.forEach((m, i) => {
      days[i % n].activities.push(toBackendActivity(m))
    })

    return api.post<Trip>('/trips', {
      title: input.title,
      destination: input.destination,
      days,
      start_date: input.start_date || null,
      group_size: input.group_size ?? null,
    })
  },

  async updateTrip(
    tripId: string,
    patch: Partial<{
      title: string
      destination: string
      days: Day[]
      start_date: string | null
      group_size: number | null
    }>,
  ): Promise<Trip> {
    return api.patch<Trip>(`/trips/${encodeURIComponent(tripId)}`, patch)
  },

  async generateOptions(tripId: string, regenerate = false): Promise<ItineraryOption[]> {
    const suffix = regenerate ? '?regenerate=true' : ''
    const res = await api.post<BackendGenerateResponse | ItineraryOption[]>(
      `/trips/${encodeURIComponent(tripId)}/generate${suffix}`,
      undefined,
      90_000,
    )
    if (Array.isArray(res)) return res
    return res.options ?? []
  },

  async saveOption(option: ItineraryOption): Promise<ItineraryOption> {
    return api.put<ItineraryOption>(
      `/trips/${encodeURIComponent(option.trip_id)}/options/${encodeURIComponent(option.option_id)}`,
      {
        summary: option.summary,
        days: option.days,
      },
    )
  },

  async setOptionStatus(
    tripId: string,
    optionId: string,
    status: ApprovalStatus,
  ): Promise<ItineraryOption> {
    if (status !== 'approved' && status !== 'rejected') {
      throw new Error(`Unsupported status transition: ${status}`)
    }
    const action = status === 'approved' ? 'approve' : 'reject'
    return api.put<ItineraryOption>(
      `/trips/${encodeURIComponent(tripId)}/options/${encodeURIComponent(optionId)}/${action}`,
    )
  },
}
