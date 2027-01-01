export type TransportTrackingScheduleType = "morning_pickup" | "afternoon_drop"

export function transportTrackingJourneyLabel(scheduleType: TransportTrackingScheduleType): string {
  return scheduleType === "morning_pickup" ? "morning pickup" : "afternoon drop-off"
}

/** Show route timeline only while this schedule’s trip is live (driver has started it). */
export function transportTripShowsFamilyTracking(status: string | null | undefined): boolean {
  if (!status) {
    return false
  }
  return status === "active" || status === "paused"
}

export function transportTrackingEmptyStateCopy(scheduleType: TransportTrackingScheduleType): {
  title: string
  description: string
} {
  const journey = transportTrackingJourneyLabel(scheduleType)
  return {
    title: "Bus not on the road yet",
    description: `The ${journey} trip has not started today. Live stop-by-stop tracking will appear here once the driver begins the journey. You can switch between morning and afternoon above, or refresh to check again.`,
  }
}