import { driverApi } from "@/services/api/client"
import type {
  DriverAssignmentResponse,
  DriverPortalUser,
  DriverStudent,
  DriverTrackingDetail,
  DriverTripListResponse,
  TransportScheduleType,
} from "./types"

export async function fetchDriverAssignment() {
  return driverApi<DriverAssignmentResponse>("/v1/mobile/driver/assignment")
}

export async function fetchDriverMe() {
  return driverApi<{ user: DriverPortalUser }>("/v1/mobile/driver/auth/me")
}

export async function fetchDriverStudents(scheduleType: TransportScheduleType) {
  const params = new URLSearchParams({ scheduleType })
  return driverApi<{ students: DriverStudent[] }>(`/v1/mobile/driver/students?${params.toString()}`)
}

export async function fetchDriverTripTracking(tripId: string) {
  return driverApi<DriverTrackingDetail>(`/v1/mobile/driver/trips/${tripId}/tracking`)
}

export async function fetchDriverTrips(days = 30) {
  const params = new URLSearchParams({ days: String(days) })
  return driverApi<DriverTripListResponse>(`/v1/mobile/driver/trips?${params.toString()}`)
}

export async function prepareAndStartTrip(scheduleType: TransportScheduleType) {
  const prepared = await driverApi<{ trip: { id: string } }>("/v1/mobile/driver/trips/prepare", {
    method: "POST",
    body: JSON.stringify({ scheduleType }),
  })
  await driverApi(`/v1/mobile/driver/trips/${prepared.trip.id}/start`, { method: "POST" })
  return prepared.trip.id
}

export async function endDriverTrip(tripId: string) {
  await driverApi(`/v1/mobile/driver/trips/${tripId}/end`, { method: "POST" })
}

export async function logoutDriver() {
  await driverApi("/v1/mobile/driver/auth/logout", { method: "POST" })
}