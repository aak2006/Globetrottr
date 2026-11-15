import type { LatLonPoint } from '../services/routingService'

export function haversineKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 6371.0088 * 2 * Math.asin(Math.sqrt(h))
}

export interface RouteProgressMatch {
  nearestIndex: number
  distanceToRouteKm: number
  traveledKm: number
  remainingDistanceKm: number
  remainingDurationMinutes: number | null
  remainingPoints: LatLonPoint[]
  deviated: boolean
}

export function matchGpsToRoute(
  currentPos: { lat: number; lon: number },
  geometry: LatLonPoint[],
  totalDistanceKm: number,
  totalDurationMin: number | null,
  deviationThresholdKm = 0.5,
): RouteProgressMatch | null {
  if (!geometry || geometry.length < 2) return null

  let nearestIndex = 0
  let minDist = Infinity
  for (let i = 0; i < geometry.length; i += 1) {
    const d = haversineKm(currentPos, geometry[i])
    if (d < minDist) {
      minDist = d
      nearestIndex = i
    }
  }

  let traveledGeomKm = 0
  for (let i = 0; i < nearestIndex; i += 1) {
    traveledGeomKm += haversineKm(geometry[i], geometry[i + 1])
  }

  let remainingGeomKm = 0
  for (let i = nearestIndex; i < geometry.length - 1; i += 1) {
    remainingGeomKm += haversineKm(geometry[i], geometry[i + 1])
  }

  const totalGeomKm = traveledGeomKm + remainingGeomKm
  const safeTotalKm = totalDistanceKm > 0 ? totalDistanceKm : totalGeomKm
  const ratio = totalGeomKm > 0 ? remainingGeomKm / totalGeomKm : 1
  const remainingDistanceKm = Number((safeTotalKm * ratio).toFixed(2))
  const traveledKm = Number(Math.max(0, safeTotalKm - remainingDistanceKm).toFixed(2))
  const remainingDurationMinutes =
    totalDurationMin != null && totalDurationMin > 0
      ? Number((totalDurationMin * ratio).toFixed(1))
      : null

  return {
    nearestIndex,
    distanceToRouteKm: Number(minDist.toFixed(2)),
    traveledKm,
    remainingDistanceKm,
    remainingDurationMinutes,
    remainingPoints: geometry.slice(nearestIndex),
    deviated: minDist > deviationThresholdKm,
  }
}
