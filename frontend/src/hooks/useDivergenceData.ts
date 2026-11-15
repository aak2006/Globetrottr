import { useQuery } from '@tanstack/react-query'
import { getActiveTripId } from '../lib/travellerSession'
import { divergenceService } from '../services/divergenceService'

/**
 * Single source for reunion time, place, countdown, subgroups and timeline.
 */
export function useDivergenceData() {
  const tripId = getActiveTripId() || ''
  return useQuery({
    queryKey: ['divergence-state', tripId],
    queryFn: () => divergenceService.getDashboardData(tripId),
    enabled: Boolean(tripId),
    refetchOnWindowFocus: true,
  })
}
