import { api } from '../lib/api'
import type { DivergenceDashboardState, SubgroupStatus } from '../types/divergence'

export interface CreateSubgroupInput {
  name: string
  category?: string
  leader_name?: string
  leader_phone?: string
  activity_name?: string
  location_name?: string
  start_time?: string
  expected_completion_time?: string
  planned_return_time?: string
  traveller_ids?: string[]
}

export const divergenceService = {
  async getDashboardData(tripId: string): Promise<DivergenceDashboardState> {
    return api.get<DivergenceDashboardState>(
      `/trips/${encodeURIComponent(tripId)}/divergence`,
      15_000,
    )
  },

  async createSubgroup(
    tripId: string,
    payload: CreateSubgroupInput,
  ): Promise<DivergenceDashboardState> {
    return api.post<DivergenceDashboardState>(
      `/trips/${encodeURIComponent(tripId)}/divergence/subgroups`,
      payload,
      15_000,
    )
  },

  async updateSubgroupStatus(
    tripId: string,
    subgroupId: string,
    newStatus: SubgroupStatus,
    note?: string,
  ): Promise<DivergenceDashboardState> {
    return api.patch<DivergenceDashboardState>(
      `/trips/${encodeURIComponent(tripId)}/divergence/subgroups/${encodeURIComponent(subgroupId)}/status`,
      { status: newStatus, note },
      15_000,
    )
  },

  async reassignTraveller(
    tripId: string,
    travellerId: string,
    targetSubgroupId: string,
  ): Promise<DivergenceDashboardState> {
    return api.patch<DivergenceDashboardState>(
      `/trips/${encodeURIComponent(tripId)}/divergence/travellers/${encodeURIComponent(travellerId)}/reassign`,
      { target_subgroup_id: targetSubgroupId },
      15_000,
    )
  },

  async broadcastAlert(
    tripId: string,
    title: string,
    message: string,
    priority: 'normal' | 'important' | 'warning' = 'important',
  ): Promise<DivergenceDashboardState> {
    return api.post<DivergenceDashboardState>(
      `/trips/${encodeURIComponent(tripId)}/divergence/broadcast`,
      { title, message, priority },
      15_000,
    )
  },

  async resetData(tripId: string): Promise<DivergenceDashboardState> {
    return api.post<DivergenceDashboardState>(
      `/trips/${encodeURIComponent(tripId)}/divergence/reset`,
      {},
      15_000,
    )
  },
}
