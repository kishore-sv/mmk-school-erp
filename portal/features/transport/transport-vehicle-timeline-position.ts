import { haversineMeters } from "@/features/transport/transport-gps-math"

export type TimelineStopForPosition = {
  id: string
  sequence: number
  latitude?: number | null
  longitude?: number | null
}

export type TimelineStopEvent = { stopId: string; eventType: string }

export type VehicleLatestLocation = {
  latitude: number
  longitude: number
  recordedAt?: string
}

/** Top-down bus art faces up; rotate 180° to face the next stop down the timeline (higher sequence). */
export function vehicleBusPointsDownRoute(vehicleIndex: number, stopCount: number): boolean {
  if (stopCount <= 1 || vehicleIndex < 0) {
    return false
  }
  return vehicleIndex < stopCount - 1 - 0.001
}

function lastArrivedStopIndex(ordered: TimelineStopForPosition[], stopEvents: TimelineStopEvent[]) {
  const arrived = new Set(stopEvents.filter((e) => e.eventType === "arrived").map((e) => e.stopId))
  for (let i = ordered.length - 1; i >= 0; i -= 1) {
    if (arrived.has(ordered[i]!.id)) {
      return i
    }
  }
  return -1
}

/** Fractional stop index (0 … n−1) for placing the vehicle icon on the route timeline. */
export function vehicleTimelineIndex(
  stops: TimelineStopForPosition[],
  stopEvents: TimelineStopEvent[],
  latestLocation: VehicleLatestLocation | null | undefined,
): number | null {
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence)
  if (ordered.length === 0) {
    return null
  }

  const geoStops = ordered.filter((s) => s.latitude != null && s.longitude != null)
  const lastArrived = lastArrivedStopIndex(ordered, stopEvents)

  if (latestLocation && geoStops.length >= 1) {
    if (geoStops.length === 1) {
      const only = geoStops[0]!
      const dist = haversineMeters(
        latestLocation.latitude,
        latestLocation.longitude,
        only.latitude!,
        only.longitude!,
      )
      const idx = ordered.findIndex((s) => s.id === only.id)
      return dist <= 120 ? idx : idx
    }

    let bestSegment = 0
    let bestT = 0
    let bestDist = Number.POSITIVE_INFINITY

    for (let i = 0; i < geoStops.length - 1; i += 1) {
      const a = geoStops[i]!
      const b = geoStops[i + 1]!
      const aIndex = ordered.findIndex((s) => s.id === a.id)
      const bIndex = ordered.findIndex((s) => s.id === b.id)
      const { t, distance } = projectOntoSegment(
        a.latitude!,
        a.longitude!,
        b.latitude!,
        b.longitude!,
        latestLocation.latitude,
        latestLocation.longitude,
      )
      if (distance < bestDist) {
        bestDist = distance
        bestSegment = aIndex
        bestT = t * Math.max(1, bIndex - aIndex)
      }
    }

    const fromGps = bestSegment + Math.min(1, Math.max(0, bestT))
    if (lastArrived >= 0) {
      return Math.max(lastArrived, Math.min(ordered.length - 1, fromGps))
    }
    return Math.min(ordered.length - 1, Math.max(0, fromGps))
  }

  if (lastArrived >= 0) {
    return lastArrived
  }

  return null
}

function projectOntoSegment(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  lat: number,
  lon: number,
): { t: number; distance: number } {
  const ax = lon1
  const ay = lat1
  const bx = lon2
  const by = lat2
  const px = lon
  const py = lat
  const abx = bx - ax
  const aby = by - ay
  const lenSq = abx * abx + aby * aby
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq))
  const projLat = ay + t * aby
  const projLon = ax + t * abx
  return { t, distance: haversineMeters(lat, lon, projLat, projLon) }
}