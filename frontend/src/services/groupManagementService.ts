import { api } from '../lib/api'
import { getInitialGroups } from '../mocks/groupManagementMockData'
import type { Trip } from '../types'
import type {
  ActivityLevel,
  AddTravellerInput,
  GroupId,
  GroupManagementData,
  GroupTraveller,
  PreferredPace,
  RegistrationStatus,
  TripGroup,
  UpdateTravellerInput,
} from '../types/groupManagement'

interface BackendTripTravellerItem {
  trip_id: string
  traveller_id: string
  joined_at: string | null
  preferences: {
    traveller_id: string
    name?: string | null
    email?: string | null
    interests?: string[]
    preferred_pace?: string
    activity_level?: string
  }
}

interface CohortMeta {
  group_id: GroupId | null
  status: RegistrationStatus
  phone: string
  emergency_contact?: string
  dietary_notes?: string
  notes?: string
}

const metaStorageKey = (tripId: string) => `globetrottr_group_meta_${tripId}`

function loadMetaMap(tripId: string): Record<string, CohortMeta> {
  try {
    const raw = sessionStorage.getItem(metaStorageKey(tripId))
    return raw ? (JSON.parse(raw) as Record<string, CohortMeta>) : {}
  } catch {
    return {}
  }
}

function saveMetaMap(tripId: string, map: Record<string, CohortMeta>) {
  try {
    sessionStorage.setItem(metaStorageKey(tripId), JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

function toActivityLevel(raw?: string): ActivityLevel {
  const v = (raw || '').toLowerCase()
  if (v === 'low') return 'Low'
  if (v === 'high') return 'High'
  return 'Medium'
}

function toPreferredPace(raw?: string): PreferredPace {
  const v = (raw || '').toLowerCase()
  if (v === 'slow' || v === 'relaxed') return 'Relaxed'
  if (v === 'fast' || v === 'adventure') return 'Adventure'
  return 'Balanced'
}

function toBackendActivity(level: ActivityLevel): 'low' | 'medium' | 'high' {
  return level.toLowerCase() as 'low' | 'medium' | 'high'
}

function toBackendPace(pace: PreferredPace): 'relaxed' | 'balanced' | 'adventure' {
  return pace.toLowerCase() as 'relaxed' | 'balanced' | 'adventure'
}

function mapTraveller(item: BackendTripTravellerItem, metaMap: Record<string, CohortMeta>): GroupTraveller {
  const meta = metaMap[item.traveller_id]
  return {
    traveller_id: item.traveller_id,
    trip_id: item.trip_id,
    name: item.preferences.name || item.traveller_id,
    email: item.preferences.email || '',
    phone: meta?.phone || '—',
    interests: item.preferences.interests || [],
    activity_level: toActivityLevel(item.preferences.activity_level),
    preferred_pace: toPreferredPace(item.preferences.preferred_pace),
    group_id: meta?.group_id ?? null,
    status: meta?.status ?? 'Confirmed',
    registered_at: item.joined_at ? item.joined_at.slice(0, 10) : new Date().toISOString().slice(0, 10),
    emergency_contact: meta?.emergency_contact,
    dietary_notes: meta?.dietary_notes,
    notes: meta?.notes,
  }
}

function assertGroupCapacity(
  groups: TripGroup[],
  travellers: GroupTraveller[],
  targetGroupId: GroupId | null,
  excludeTravellerId?: string,
) {
  if (!targetGroupId) return
  const group = groups.find((g) => g.group_id === targetGroupId)
  if (!group) throw new Error('Selected group does not exist.')
  const currentCount = travellers.filter(
    (t) => t.group_id === targetGroupId && t.traveller_id !== excludeTravellerId,
  ).length
  if (currentCount >= group.capacity) {
    throw new Error(
      `${group.name} is at full capacity (${currentCount}/${group.capacity}). Move or remove a member before assigning.`,
    )
  }
}

export const groupManagementService = {
  async getGroupManagementData(tripId: string): Promise<GroupManagementData> {
    const [trip, rawTravellers] = await Promise.all([
      api.get<Trip>(`/trips/${encodeURIComponent(tripId)}`),
      api.get<BackendTripTravellerItem[]>(`/trips/${encodeURIComponent(tripId)}/travellers`),
    ])
    const groups = getInitialGroups(tripId)
    const metaMap = loadMetaMap(tripId)
    const travellers = rawTravellers.map((item) => mapTraveller(item, metaMap))
    return { trip, groups, travellers }
  },

  async addTraveller(tripId: string, input: AddTravellerInput): Promise<{ groups: TripGroup[]; travellers: GroupTraveller[] }> {
    const current = await this.getGroupManagementData(tripId)
    assertGroupCapacity(current.groups, current.travellers, input.group_id)

    const nextNum =
      current.travellers.reduce((max, t) => {
        const match = t.traveller_id.match(/\d+/)
        const parsed = match ? Number.parseInt(match[0], 10) : 0
        return Number.isFinite(parsed) ? Math.max(max, parsed) : max
      }, 0) + 1
    const travellerId = `TRV${String(nextNum).padStart(3, '0')}_${Date.now().toString(36).slice(-3).toUpperCase()}`

    await api.post(`/trips/${encodeURIComponent(tripId)}/travellers`, {
      traveller_id: travellerId,
      name: input.name.trim(),
      email: input.email.trim(),
      interests: input.interests,
      activity_level: toBackendActivity(input.activity_level),
      preferred_pace: toBackendPace(input.preferred_pace),
    })

    const metaMap = loadMetaMap(tripId)
    metaMap[travellerId] = {
      group_id: input.group_id,
      status: input.status ?? 'Pending',
      phone: input.phone.trim(),
      emergency_contact: input.emergency_contact?.trim() || undefined,
      dietary_notes: input.dietary_notes?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
    }
    saveMetaMap(tripId, metaMap)

    const updated = await this.getGroupManagementData(tripId)
    return { groups: updated.groups, travellers: updated.travellers }
  },

  async updateTraveller(
    tripId: string,
    travellerId: string,
    patch: UpdateTravellerInput,
  ): Promise<{ groups: TripGroup[]; travellers: GroupTraveller[] }> {
    const current = await this.getGroupManagementData(tripId)
    const existing = current.travellers.find((t) => t.traveller_id === travellerId)
    if (!existing) throw new Error(`Traveller ${travellerId} not found.`)

    if (patch.group_id !== undefined) {
      assertGroupCapacity(current.groups, current.travellers, patch.group_id, travellerId)
    }

    if (
      patch.name !== undefined ||
      patch.email !== undefined ||
      patch.interests !== undefined ||
      patch.activity_level !== undefined ||
      patch.preferred_pace !== undefined
    ) {
      await api.put(
        `/trips/${encodeURIComponent(tripId)}/travellers/${encodeURIComponent(travellerId)}/preferences`,
        {
          traveller_id: travellerId,
          trip_id: tripId,
          name: (patch.name ?? existing.name).trim(),
          email: (patch.email ?? existing.email).trim(),
          interests: patch.interests ?? existing.interests,
          activity_level: toBackendActivity(patch.activity_level ?? existing.activity_level),
          preferred_pace: toBackendPace(patch.preferred_pace ?? existing.preferred_pace),
        },
      )
    }

    const metaMap = loadMetaMap(tripId)
    metaMap[travellerId] = {
      group_id: patch.group_id !== undefined ? patch.group_id : existing.group_id,
      status: patch.status ?? existing.status,
      phone: patch.phone !== undefined ? patch.phone.trim() : existing.phone,
      emergency_contact: patch.emergency_contact ?? existing.emergency_contact,
      dietary_notes: patch.dietary_notes ?? existing.dietary_notes,
      notes: patch.notes ?? existing.notes,
    }
    saveMetaMap(tripId, metaMap)

    const updated = await this.getGroupManagementData(tripId)
    return { groups: updated.groups, travellers: updated.travellers }
  },

  async assignTravellerToGroup(
    tripId: string,
    travellerId: string,
    groupId: GroupId | null,
  ): Promise<{ groups: TripGroup[]; travellers: GroupTraveller[] }> {
    return this.updateTraveller(tripId, travellerId, { group_id: groupId })
  },

  async updateRegistrationStatus(
    tripId: string,
    travellerId: string,
    status: RegistrationStatus,
  ): Promise<{ groups: TripGroup[]; travellers: GroupTraveller[] }> {
    return this.updateTraveller(tripId, travellerId, { status })
  },

  async removeTraveller(
    tripId: string,
    travellerId: string,
  ): Promise<{ groups: TripGroup[]; travellers: GroupTraveller[] }> {
    await api.delete(`/trips/${encodeURIComponent(tripId)}/travellers/${encodeURIComponent(travellerId)}`)
    const metaMap = loadMetaMap(tripId)
    delete metaMap[travellerId]
    saveMetaMap(tripId, metaMap)
    const updated = await this.getGroupManagementData(tripId)
    return { groups: updated.groups, travellers: updated.travellers }
  },

  async resetMockData(tripId: string): Promise<{ groups: TripGroup[]; travellers: GroupTraveller[] }> {
    sessionStorage.removeItem(metaStorageKey(tripId))
    const updated = await this.getGroupManagementData(tripId)
    return { groups: updated.groups, travellers: updated.travellers }
  },
}
