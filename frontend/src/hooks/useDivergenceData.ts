import { useQuery } from '@tanstack/react-query'
import { divergenceService } from '../services/divergenceService'

/**
 * Single source for reunion time, place, countdown, subgroups and timeline on every page.
 * Reads the same state the coordinator's Divergence dashboard writes, so all pages agree.
 * Swap divergenceService for the real endpoint when the backend is ready; callers don't change.
 */
export function useDivergenceData() {
  return useQuery({
    queryKey: ['divergence-state'],
    queryFn: () => divergenceService.getDashboardData(),
    // The coordinator may change statuses in another tab; refetch when this tab regains focus
    refetchOnWindowFocus: true,
  })
}
