import type { LocationObject } from "expo-location"
import * as Location from "expo-location"
import * as TaskManager from "expo-task-manager"

import { driverApi, setDriverApiSession } from "@/services/api/client"
import { readActiveTripId, saveActiveTripId } from "@/services/auth/active-trip-store"
import { readDriverSession } from "@/services/auth/session-store"

export const DRIVER_LOCATION_TASK = "mmk-driver-location-task"

let activeTripId: string | null = null
let foregroundWatch: Location.LocationSubscription | null = null

export function setActiveTripForTracking(tripId: string | null) {
  activeTripId = tripId
}

function normalizeSpeed(speed: number | null | undefined) {
  return speed != null && Number.isFinite(speed) && speed >= 0 ? speed : null
}

function normalizeHeading(heading: number | null | undefined) {
  return heading != null && Number.isFinite(heading) && heading >= 0 ? heading : null
}

export async function postTripLocations(tripId: string, locations: LocationObject[]) {
  if (locations.length === 0) {
    return
  }
  const stored = await readDriverSession()
  if (!stored) {
    return
  }
  setDriverApiSession(stored.accessToken, stored.schoolCode)
  await driverApi(`/v1/mobile/driver/trips/${tripId}/locations`, {
    method: "POST",
    body: JSON.stringify({
      locations: locations.map((loc) => ({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracyMeters: loc.coords.accuracy,
        speedMps: normalizeSpeed(loc.coords.speed),
        headingDegrees: normalizeHeading(loc.coords.heading),
        recordedAt: new Date(loc.timestamp).toISOString(),
      })),
    }),
  })
}

TaskManager.defineTask(DRIVER_LOCATION_TASK, async ({ data, error }) => {
  if (error || !activeTripId) {
    return
  }
  const locations = (data as { locations?: LocationObject[] })?.locations ?? []
  try {
    await postTripLocations(activeTripId, locations)
  } catch {
    // Background task must not throw; next batch will retry.
  }
})

async function startBackgroundUpdates() {
  const background = await Location.requestBackgroundPermissionsAsync()
  if (!background.granted) {
    return false
  }
  await Location.startLocationUpdatesAsync(DRIVER_LOCATION_TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 8_000,
    distanceInterval: 10,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: "MMK Driver tracking",
      notificationBody: "Sharing live location during an active trip.",
    },
  })
  return true
}

async function startForegroundWatch(tripId: string) {
  if (foregroundWatch) {
    foregroundWatch.remove()
    foregroundWatch = null
  }
  foregroundWatch = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 8_000,
      distanceInterval: 10,
    },
    (loc) => {
      void postTripLocations(tripId, [loc]).catch(() => {})
    },
  )
}

export async function startBackgroundTracking(tripId: string) {
  const permission = await Location.requestForegroundPermissionsAsync()
  if (!permission.granted) {
    throw new Error("Location permission is required.")
  }
  setActiveTripForTracking(tripId)
  await saveActiveTripId(tripId)

  let backgroundStarted = false
  try {
    backgroundStarted = await startBackgroundUpdates()
  } catch {
    backgroundStarted = false
  }

  if (!backgroundStarted) {
    await startForegroundWatch(tripId)
  }
}

export async function resumeBackgroundTrackingIfNeeded(tripId: string) {
  const stored = await readActiveTripId()
  if (stored !== tripId) {
    await saveActiveTripId(tripId)
  }
  try {
    await startBackgroundTracking(tripId)
    return true
  } catch {
    return false
  }
}

export async function stopBackgroundTracking() {
  setActiveTripForTracking(null)
  await saveActiveTripId(null)
  if (foregroundWatch) {
    foregroundWatch.remove()
    foregroundWatch = null
  }
  const started = await Location.hasStartedLocationUpdatesAsync(DRIVER_LOCATION_TASK)
  if (started) {
    await Location.stopLocationUpdatesAsync(DRIVER_LOCATION_TASK)
  }
}