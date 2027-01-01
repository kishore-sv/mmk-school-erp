import { journeyScheduleLabel } from "@/lib/transport-tracking-copy"
import type {
  DriverActiveTrip,
  DriverAssignment,
  DriverCompletedTripToday,
  TransportScheduleType,
} from "@/services/driver/types"

export function journeyActiveTrip(
  globalActiveTrip: DriverActiveTrip | null | undefined,
  scheduleType: TransportScheduleType,
): DriverActiveTrip | null {
  if (!globalActiveTrip || globalActiveTrip.scheduleType !== scheduleType) {
    return null
  }
  return globalActiveTrip
}

export function otherJourneyHasOpenTrip(
  globalActiveTrip: DriverActiveTrip | null | undefined,
  scheduleType: TransportScheduleType,
): boolean {
  return Boolean(globalActiveTrip && globalActiveTrip.scheduleType !== scheduleType)
}

export function canStartJourneyTrip(input: {
  assignment: DriverAssignment | null | undefined
  scheduleType: TransportScheduleType
  globalActiveTrip: DriverActiveTrip | null | undefined
  completedTrip: DriverCompletedTripToday | null | undefined
}): boolean {
  const schedule = input.assignment?.schedules.find((s) => s.scheduleType === input.scheduleType)
  if (!schedule || schedule.stops.length === 0) {
    return false
  }
  if (input.completedTrip?.endedAt) {
    return false
  }
  const active = input.globalActiveTrip
  if (active && active.scheduleType !== input.scheduleType) {
    return false
  }
  if (active && (active.status === "active" || active.status === "paused")) {
    return false
  }
  return true
}

export function otherJourneyTripHint(
  globalActiveTrip: DriverActiveTrip | null | undefined,
  scheduleType: TransportScheduleType,
): string | null {
  if (!otherJourneyHasOpenTrip(globalActiveTrip, scheduleType)) {
    return null
  }
  return `Finish ${journeyScheduleLabel(globalActiveTrip!.scheduleType).toLowerCase()} before starting this journey.`
}

export function gpsTrackingErrorForJourney(input: {
  globalActiveTrip: DriverActiveTrip | null | undefined
  scheduleType: TransportScheduleType
  trackingActive: boolean
  trackingError: string | null
}): string | null {
  const journeyTrip = journeyActiveTrip(input.globalActiveTrip, input.scheduleType)
  if (!journeyTrip) {
    return null
  }
  if (journeyTrip.status !== "active" && journeyTrip.status !== "paused") {
    return null
  }
  if (input.trackingActive) {
    return null
  }
  return input.trackingError
}