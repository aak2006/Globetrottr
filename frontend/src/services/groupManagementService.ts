import { fetchTrip } from '../mocks'
import { getInitialGroups, getInitialTravellers } from '../mocks/groupManagementMockData'
import type {
  AddTravellerInput,
  GroupId,
  GroupManagementData,
  GroupTraveller,
  RegistrationStatus,
  TripGroup,
  UpdateTravellerInput,
} from '../types/groupManagement'

interface StoredGroupState {
  groups: TripGroup[]
  travellers: GroupTraveller[]
}

const storageKey = (tripId: string) => `globetrottr_group_mgmt_${tripId}`
const delay = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms))

function loadStoredState(tripId: string): StoredGroupState {
  try {
    const raw = sessionStorage.getItem(storageKey(tripId))
    if (raw) {
      return JSON.parse(raw) as StoredGroupState
    }
  } catch (err) {
    console.warn('Could not read group management state from sessionStorage:', err)
  }
  return {
    groups: getInitialGroups(tripId),
    travellers: getInitialTravellers(tripId),
  }
}

function saveStoredState(tripId: string, state: StoredGroupState) {
  try {
    sessionStorage.setItem(storageKey(tripId), JSON.stringify(state))
  } catch (err) {
    console.warn('Could not persist group management state:', err)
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
  if (!group) {
    throw new Error('Selected group does not exist.')
  }
  const currentCount = travellers.filter(
    (t) => t.group_id === targetGroupId && t.traveller_id !== excludeTravellerId,
  ).length
  if (currentCount >= group.capacity) {
    throw new Error(
      `${group.name} is at full capacity (${currentCount}/${group.capacity}). Move or remove a member before assigning.`,
    )
  }
}

function nextTravellerId(travellers: GroupTraveller[]): string {
  const maxNum = travellers.reduce((max, t) => {
    const match = t.traveller_id.match(/\d+/)
    const parsed = match ? Number.parseInt(match[0], 10) : 0
    return Number.isFinite(parsed) ? Math.max(max, parsed) : max
  }, 0)
  return `TRV${String(maxNum + 1).padStart(3, '0')}`
}

/**
 * Mock-backed Group Management service.
 * Replace individual method bodies with FastAPI calls when backend endpoints are ready.
 */
export const groupManagementService = {
  async getGroupManagementData(tripId: string): Promise<GroupManagementData> {
    const [trip] = await Promise.all([fetchTrip(tripId), delay(180)])
    if (!trip) {
      throw new Error(`Trip ${tripId} was not found.`)
    }
    const state = loadStoredState(tripId)
    return {
      trip,
      groups: state.groups,
      travellers: state.travellers,
    }
  },

  async addTraveller(tripId: string, input: AddTravellerInput): Promise<StoredGroupState> {
    await delay(180)
    const state = loadStoredState(tripId)
    assertGroupCapacity(state.groups, state.travellers, input.group_id)

    const duplicateEmail = state.travellers.some(
      (t) => t.email.trim().toLowerCase() === input.email.trim().toLowerCase(),
    )
    if (duplicateEmail) {
      throw new Error('A traveller with this email address is already registered for this trip.')
    }

    const newTraveller: GroupTraveller = {
      traveller_id: nextTravellerId(state.travellers),
      trip_id: tripId,
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      interests: [...input.interests],
      activity_level: input.activity_level,
      preferred_pace: input.preferred_pace,
      group_id: input.group_id,
      status: input.status ?? 'Pending',
      registered_at: new Date().toISOString().slice(0, 10),
      emergency_contact: input.emergency_contact?.trim() || undefined,
      dietary_notes: input.dietary_notes?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
    }

    const updated: StoredGroupState = {
      groups: state.groups,
      travellers: [newTraveller, ...state.travellers],
    }
    saveStoredState(tripId, updated)
    return updated
  },

  async updateTraveller(
    tripId: string,
    travellerId: string,
    patch: UpdateTravellerInput,
  ): Promise<StoredGroupState> {
    await delay(160)
    const state = loadStoredState(tripId)
    const index = state.travellers.findIndex((t) => t.traveller_id === travellerId)
    if (index === -1) {
      throw new Error(`Traveller ${travellerId} not found.`)
    }

    if (patch.group_id !== undefined) {
      assertGroupCapacity(state.groups, state.travellers, patch.group_id, travellerId)
    }

    if (patch.email) {
      const normalized = patch.email.trim().toLowerCase()
      const conflict = state.travellers.some(
        (t) => t.traveller_id !== travellerId && t.email.trim().toLowerCase() === normalized,
      )
      if (conflict) {
        throw new Error('Another traveller is already registered with this email address.')
      }
    }

    const current = state.travellers[index]
    const updatedTraveller: GroupTraveller = {
      ...current,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : current.name,
      email: patch.email !== undefined ? patch.email.trim() : current.email,
      phone: patch.phone !== undefined ? patch.phone.trim() : current.phone,
      interests: patch.interests !== undefined ? [...patch.interests] : current.interests,
    }

    const nextTravellers = [...state.travellers]
    nextTravellers[index] = updatedTraveller
    const updated: StoredGroupState = { groups: state.groups, travellers: nextTravellers }
    saveStoredState(tripId, updated)
    return updated
  },

  async assignTravellerToGroup(
    tripId: string,
    travellerId: string,
    groupId: GroupId | null,
  ): Promise<StoredGroupState> {
    return this.updateTraveller(tripId, travellerId, { group_id: groupId })
  },

  async updateRegistrationStatus(
    tripId: string,
    travellerId: string,
    status: RegistrationStatus,
  ): Promise<StoredGroupState> {
    return this.updateTraveller(tripId, travellerId, { status })
  },

  async removeTraveller(tripId: string, travellerId: string): Promise<StoredGroupState> {
    await delay(160)
    const state = loadStoredState(tripId)
    const exists = state.travellers.some((t) => t.traveller_id === travellerId)
    if (!exists) {
      throw new Error(`Traveller ${travellerId} not found.`)
    }
    const updated: StoredGroupState = {
      groups: state.groups,
      travellers: state.travellers.filter((t) => t.traveller_id !== travellerId),
    }
    saveStoredState(tripId, updated)
    return updated
  },

  async resetMockData(tripId: string): Promise<StoredGroupState> {
    await delay(120)
    const initial: StoredGroupState = {
      groups: getInitialGroups(tripId),
      travellers: getInitialTravellers(tripId),
    }
    saveStoredState(tripId, initial)
    return initial
  },
}
