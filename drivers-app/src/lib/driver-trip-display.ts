import type { DriverTripSummary } from "@/services/driver/types"

export function groupDriverTripsByDate(trips: DriverTripSummary[]): { tripDate: string; trips: DriverTripSummary[] }[] {
  const map = new Map<string, DriverTripSummary[]>()
  for (const trip of trips) {
    const bucket = map.get(trip.tripDate) ?? []
    bucket.push(trip)
    map.set(trip.tripDate, bucket)
  }
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([tripDate, dayTrips]) => ({ tripDate, trips: dayTrips }))
}

export function driverTripStatusLabel(status: string): string {
  switch (status) {
    case "completed":
      return "Completed"
    case "active":
      return "In progress"
    case "paused":
      return "Paused"
    case "ready":
      return "Ready"
    case "cancelled":
      return "Cancelled"
    case "interrupted":
      return "Interrupted"
    default:
      return status.replace(/_/g, " ")
  }
}

export function driverTripStatusTone(
  status: string,
): "success" | "primary" | "warning" | "muted" | "destructive" {
  switch (status) {
    case "completed":
      return "success"
    case "active":
    case "ready":
      return "primary"
    case "paused":
    case "interrupted":
      return "warning"
    case "cancelled":
      return "destructive"
    default:
      return "muted"
  }
}