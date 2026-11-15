import { API_BASE_URL, ApiClientError, api, getCurrentUserRole } from '../lib/api'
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
  const locName = m.location?.name?.trim() || ''
  const hasCoords = m.location?.latitude != null || m.location?.longitude != null
  return {
    activity_id: m.activity_id,
    name: m.name,
    description: m.description ?? '',
    location:
      locName || hasCoords
        ? {
            name: locName || null,
            latitude: m.location?.latitude ?? null,
            longitude: m.location?.longitude ?? null,
          }
        : null,
    duration: m.duration_minutes != null && m.duration_minutes > 0 ? m.duration_minutes : null,
    category: m.category ?? 'sightseeing',
    interest_tags: m.interest_tags ?? [],
    is_fixed: m.is_fixed ?? false,
    is_optional: false,
    walking_level: LEVEL[m.intensity ?? 'low'],
    start_time: m.start_time ?? null,
    end_time: m.end_time ?? null,
  }
}

export interface ParsedTripMetadata {
  title?: string
  destination?: string
  duration_days?: number | null
  start_date?: string | null
  overview?: string
  notes?: string[]
  preferences?: string[]
  accommodation?: string[]
  transport?: string[]
}

export interface ParsedItineraryResponse {
  filename: string
  file_type: string
  valid: boolean
  activity_count: number
  day_count: number
  summary: string
  trip_metadata?: ParsedTripMetadata
  activities: MasterActivity[]
  validation_errors: string[]
  warnings: string[]
  unparsed_lines: string[]
  extracted_text_preview: string
}

export const tripsService = {
  async parseItineraryFile(
    file: File,
    onProgress?: (percent: number) => void,
    destination?: string,
  ): Promise<ParsedItineraryResponse> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${API_BASE_URL}/itineraries/parse`)
      xhr.setRequestHeader('X-User-Role', getCurrentUserRole())
      xhr.timeout = 30_000

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100))
        }
      }

      xhr.onload = () => {
        let payload: unknown
        try {
          payload = xhr.responseText ? JSON.parse(xhr.responseText) : null
        } catch {
          payload = null
        }
        if (xhr.status >= 200 && xhr.status < 300 && payload) {
          onProgress?.(100)
          resolve(payload as ParsedItineraryResponse)
          return
        }
        const detail =
          payload && typeof payload === 'object' && 'detail' in payload
            ? String((payload as { detail: unknown }).detail)
            : `Failed to parse file (HTTP ${xhr.status})`
        reject(new ApiClientError(detail, { status: xhr.status, detail }))
      }

      xhr.onerror = () => {
        reject(
          new ApiClientError(
            'Unable to reach the backend parser. Check that the API server is running.',
            { status: 0, isNetworkError: true },
          ),
        )
      }

      xhr.ontimeout = () => {
        reject(
          new ApiClientError('Document parsing timed out. Please try again.', {
            status: 0,
            isTimeout: true,
          }),
        )
      }

      const formData = new FormData()
      formData.append('file', file)
      if (destination?.trim()) {
        formData.append('destination', destination.trim())
      }
      xhr.send(formData)
    })
  },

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
      const dayIdx =
        m.day_number && m.day_number >= 1 && m.day_number <= n
          ? m.day_number - 1
          : i % n
      days[dayIdx].activities.push(toBackendActivity(m))
    })

    return api.post<Trip>('/trips', {
      title: input.title,
      destination: input.destination,
      days,
      start_date: input.start_date || null,
      group_size: input.group_size ?? null,
      duration_days: n,
      overview: input.overview || null,
      notes: input.notes ?? [],
      preferences: input.preferences ?? [],
      accommodation: input.accommodation ?? [],
      transport: input.transport ?? [],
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
