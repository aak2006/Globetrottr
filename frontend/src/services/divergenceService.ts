import type {
  ControlledDivergenceTrip,
  DivergenceTraveller,
  DivergenceSubgroup,
  DivergenceTimelineEvent,
  DivergenceNotification,
  SubgroupStatus,
} from '../types/divergence'
import {
  initialDivergenceTrip,
  initialTravellers,
  initialSubgroups,
  initialTimelineEvents,
  initialNotifications,
} from '../mocks/divergenceMockData'

const STORAGE_KEY = 'globetrottr_divergence_state_TRIP001'

interface DivergenceState {
  trip: ControlledDivergenceTrip
  subgroups: DivergenceSubgroup[]
  travellers: DivergenceTraveller[]
  timelineEvents: DivergenceTimelineEvent[]
  notifications: DivergenceNotification[]
}

function loadState(): DivergenceState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) {
      return JSON.parse(raw)
    }
  } catch (e) {
    console.warn('Could not read divergence state from storage:', e)
  }
  return {
    trip: initialDivergenceTrip,
    subgroups: initialSubgroups,
    travellers: initialTravellers,
    timelineEvents: initialTimelineEvents,
    notifications: initialNotifications,
  }
}

function saveState(state: DivergenceState) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (e) {
    console.warn('Could not save divergence state:', e)
  }
}

const delay = (ms: number = 200) => new Promise((resolve) => setTimeout(resolve, ms))

export const divergenceService = {
  async getDashboardData(): Promise<DivergenceState> {
    await delay(250)
    return loadState()
  },

  async updateSubgroupStatus(
    subgroupId: string,
    newStatus: SubgroupStatus,
    note?: string
  ): Promise<DivergenceState> {
    await delay(200)
    const state = loadState()
    const group = state.subgroups.find((g) => g.subgroup_id === subgroupId)

    if (!group) throw new Error(`Subgroup ${subgroupId} not found.`)

    const prevStatus = group.status
    group.status = newStatus

    // Generate automatic notification
    const priority = newStatus === 'Delayed' ? 'warning' : 'normal'
    const newNotif: DivergenceNotification = {
      id: `NOTIF_${Date.now()}`,
      timestamp: 'Just now',
      title: `${group.name} Status: ${newStatus}`,
      message:
        note ||
        `Status changed from ${prevStatus} to ${newStatus}.${
          newStatus === 'Delayed'
            ? ' WARNING: Leader informed team of transit bottleneck.'
            : newStatus === 'Reunited'
            ? ' Leader confirmed all assigned members are present.'
            : ''
        }`,
      priority,
      subgroup_id: subgroupId,
    }

    state.notifications.unshift(newNotif)
    saveState(state)
    return state
  },

  async reassignTraveller(
    travellerId: string,
    targetSubgroupId: string
  ): Promise<DivergenceState> {
    await delay(200)
    const state = loadState()

    const traveller = state.travellers.find((t) => t.traveller_id === travellerId)
    if (!traveller) throw new Error(`Traveller ${travellerId} not found.`)

    const previousSubgroupId = traveller.subgroup_id
    if (previousSubgroupId === targetSubgroupId) return state

    // 1. Remove traveller from previous subgroup
    const prevGroup = state.subgroups.find((g) => g.subgroup_id === previousSubgroupId)
    if (prevGroup) {
      prevGroup.traveller_ids = prevGroup.traveller_ids.filter((id) => id !== travellerId)
    }

    // 2. Add traveller to target subgroup (ensuring strictly unique assignment)
    const targetGroup = state.subgroups.find((g) => g.subgroup_id === targetSubgroupId)
    if (!targetGroup) throw new Error(`Target subgroup ${targetSubgroupId} not found.`)

    if (!targetGroup.traveller_ids.includes(travellerId)) {
      targetGroup.traveller_ids.push(travellerId)
    }

    // 3. Update traveller record
    traveller.subgroup_id = targetSubgroupId

    // 4. Log notification
    const newNotif: DivergenceNotification = {
      id: `NOTIF_${Date.now()}`,
      timestamp: 'Just now',
      title: 'Traveller Reassigned',
      message: `${traveller.name} was moved from ${prevGroup?.name || 'previous group'} to ${
        targetGroup.name
      }.`,
      priority: 'normal',
      subgroup_id: targetSubgroupId,
    }

    state.notifications.unshift(newNotif)
    saveState(state)
    return state
  },

  async broadcastAlert(
    title: string,
    message: string,
    priority: 'normal' | 'important' | 'warning' = 'important'
  ): Promise<DivergenceState> {
    await delay(150)
    const state = loadState()
    const newNotif: DivergenceNotification = {
      id: `NOTIF_${Date.now()}`,
      timestamp: 'Just now',
      title,
      message,
      priority,
    }
    state.notifications.unshift(newNotif)
    saveState(state)
    return state
  },

  async resetData(): Promise<DivergenceState> {
    sessionStorage.removeItem(STORAGE_KEY)
    return loadState()
  },
}
