import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { tripsService } from '../services/tripsService'

const KEY = 'globetrottr_current_trip'

function readStored(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/**
 * The trip the company sidebar's "Current trip" links point at:
 * the trip in the URL if you're on one of its pages, else the last one you opened,
 * else your first trip.
 */
export function useCurrentTrip() {
  const { pathname } = useLocation()
  const fromUrl = pathname.match(/^\/company\/trips\/([^/]+)\//)?.[1]
  const urlTripId = fromUrl && fromUrl !== 'new' ? decodeURIComponent(fromUrl) : null

  const { data: summaries } = useQuery({ queryKey: ['trip-summaries'], queryFn: () => tripsService.fetchTripSummaries() })

  useEffect(() => {
    if (!urlTripId) return
    try {
      localStorage.setItem(KEY, urlTripId)
    } catch {
      /* storage unavailable: falls back to the first trip */
    }
  }, [urlTripId])

  const stored = readStored()
  const known = (id: string | null) => (id && summaries?.some((s) => s.trip.trip_id === id) ? id : null)
  const tripId = urlTripId ?? known(stored) ?? summaries?.[0]?.trip.trip_id ?? stored ?? null
  const title = summaries?.find((s) => s.trip.trip_id === tripId)?.trip.title ?? null

  return { tripId, title }
}
