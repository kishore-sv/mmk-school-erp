export type TransportTrackingScheduleType = "morning_pickup" | "afternoon_drop"

export function journeyScheduleLabel(scheduleType: TransportTrackingScheduleType): string {
  return scheduleType === "morning_pickup" ? "Morning pickup" : "Afternoon drop"
}

export function transportTrackingJourneyLabel(scheduleType: TransportTrackingScheduleType): string {
  return scheduleType === "morning_pickup" ? "morning pickup" : "afternoon drop-off"
}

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
    description: `The ${journey} trip has not started today. Live stop-by-stop tracking will appear here once the driver begins the journey. Use the tabs above to check the other journey.`,
  }
}