import {
  vehicleTimelineIndex,
  type VehicleLatestLocation,
} from "@/features/transport/transport-vehicle-timeline-position"

/** The driver app sends a fix every few seconds while moving; older than this is shown as stale. */
const GPS_STALE_AFTER_MS = 2 * 60 * 1000

const REACHED_EVENT_TYPES = new Set(["arrived", "departed", "manual"])

export type TrackingStop = {
  id: string
  stopName: string
  sequence: number
  arrivalTime: string
  arrivalTimeDisplay?: string
  latitude?: number | null
  longitude?: number | null
}

export type TrackingStopEvent = { stopId: string; eventType: string; recordedAt?: string }

/** `unrecorded`: the bus is past this stop, but no arrival was captured for it. */
export type TrackingStopStatus = "reached" | "skipped" | "next" | "upcoming" | "unrecorded"

export type TrackingTimelineStop = TrackingStop & {
  status: TrackingStopStatus
  /** Actual minus scheduled arrival, only for stops with a recorded arrival. */
  delayMinutes: number | null
}

export type TrackingNextStop = {
  stop: TrackingTimelineStop
  position: number
  /** Scheduled time plus the delay at the last reached stop. Null when there is nothing to base it on. */
  estimate: { time: string; delayMinutes: number; fromStopName: string } | null
  /** The scheduled (or estimated) time has already passed. */
  overdue: boolean
}

export type TrackingModel = {
  stops: TrackingTimelineStop[]
  next: TrackingNextStop | null
  reachedCount: number
  /** Fractional index along `stops`, or null when no position is known. */
  vehicleIndex: number | null
  lastGpsAt: string | null
  gpsStale: boolean
}

function minutesFromStorageTime(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

function minutesOfDay(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const part = (type: "hour" | "minute") => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return part("hour") * 60 + part("minute")
}

function storageTimeFromMinutes(total: number): string {
  const wrapped = ((total % 1440) + 1440) % 1440
  const hour = Math.floor(wrapped / 60)
  return `${String(hour).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`
}

export function formatScheduleDifference(minutes: number): string {
  if (minutes === 0) {
    return "On time"
  }
  const total = Math.abs(minutes)
  const hours = Math.floor(total / 60)
  const rest = total % 60
  const amount = hours === 0 ? `${rest} min` : rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
  return `${amount} ${minutes > 0 ? "late" : "early"}`
}

export function buildTrackingModel({
  stops,
  stopEvents,
  latestLocation,
  lastGpsAt,
  timeZone,
  now,
}: {
  stops: TrackingStop[]
  stopEvents: TrackingStopEvent[]
  latestLocation: VehicleLatestLocation | null
  lastGpsAt: string | null
  timeZone: string
  now: number
}): TrackingModel {
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence)

  const reachedAt = new Map<string, string | null>()
  const skipped = new Set<string>()
  for (const event of stopEvents) {
    if (event.eventType === "skipped") {
      skipped.add(event.stopId)
    } else if (REACHED_EVENT_TYPES.has(event.eventType) && !reachedAt.get(event.stopId)) {
      reachedAt.set(event.stopId, event.recordedAt ?? null)
    }
  }

  const delayFor = (stop: TrackingStop): number | null => {
    const at = reachedAt.get(stop.id)
    const scheduled = minutesFromStorageTime(stop.arrivalTime)
    return at && scheduled != null ? minutesOfDay(new Date(at), timeZone) - scheduled : null
  }

  let lastReached = -1
  ordered.forEach((stop, index) => {
    if (reachedAt.has(stop.id)) {
      lastReached = index
    }
  })

  const vehicleIndex = vehicleTimelineIndex(ordered, stopEvents, latestLocation)

  // A missed geofence must not leave "next" stuck behind the bus.
  const nextFrom = Math.max(lastReached + 1, vehicleIndex == null ? 0 : Math.ceil(vehicleIndex - 0.1))
  const nextIndex = ordered.findIndex(
    (stop, index) => index >= nextFrom && !reachedAt.has(stop.id) && !skipped.has(stop.id),
  )
  const passedUpTo = Math.max(lastReached, vehicleIndex == null ? 0 : vehicleIndex - 0.1)

  const timeline: TrackingTimelineStop[] = ordered.map((stop, index) => {
    const status: TrackingStopStatus = reachedAt.has(stop.id)
      ? "reached"
      : skipped.has(stop.id)
        ? "skipped"
        : index === nextIndex
          ? "next"
          : index < passedUpTo
            ? "unrecorded"
            : "upcoming"
    return { ...stop, status, delayMinutes: delayFor(stop) }
  })

  const gpsAt = latestLocation?.recordedAt ?? lastGpsAt
  const gpsStale = gpsAt != null && now - new Date(gpsAt).getTime() > GPS_STALE_AFTER_MS

  let next: TrackingNextStop | null = null
  const nextStop = nextIndex >= 0 ? timeline[nextIndex] : undefined
  if (nextStop) {
    const scheduled = minutesFromStorageTime(nextStop.arrivalTime)
    const lastStop = lastReached >= 0 ? timeline[lastReached] : undefined
    const lastDelay = lastStop?.delayMinutes ?? null
    const nowMinutes = minutesOfDay(new Date(now), timeZone)
    const expected = scheduled == null ? null : scheduled + (lastDelay ?? 0)
    const overdue = expected != null && nowMinutes > expected + 1

    next = {
      stop: nextStop,
      position: nextIndex + 1,
      estimate:
        !overdue && !gpsStale && expected != null && lastDelay != null && lastStop
          ? {
              time: storageTimeFromMinutes(expected),
              delayMinutes: lastDelay,
              fromStopName: lastStop.stopName,
            }
          : null,
      overdue,
    }
  }

  return {
    stops: timeline,
    next,
    reachedCount: timeline.filter((stop) => stop.status === "reached").length,
    vehicleIndex,
    lastGpsAt: gpsAt,
    gpsStale,
  }
}
