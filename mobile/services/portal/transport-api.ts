import { mobileApi } from "../api/client"
import { asArray } from "../../lib/safe-collections"

export type TransportRouteListItem = {
  id: string
  routeCode: string
  routeName: string
  driverName: string | null
  vehicleRegistration: string | null
  vehicleType: string | null
  stopCount: number
  scheduleSummary: string
}

export type TransportRouteDetail = {
  id: string
  routeCode: string
  routeName: string
  description: string | null
  driverName: string | null
  driverMobile: string | null
  vehicle: {
    registrationNumber: string
    vehicleName: string | null
    vehicleType: string
    seatingCapacity: number
  } | null
  schedules: {
    scheduleType: "morning_pickup" | "afternoon_drop"
    stops: {
      sequence: number
      stopName: string
      arrivalTime: string
      arrivalTimeDisplay: string
      landmark: string | null
    }[]
  }[]
  scheduleSummary: string
  stopCount: number
}

type PaginationMeta = {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export async function fetchTransportRoutes(
  schoolCode: string,
  accessToken: string,
  query: { page?: number; q?: string; scheduleType?: string },
) {
  const params = new URLSearchParams()
  params.set("page", String(query.page ?? 1))
  params.set("pageSize", "20")
  if (query.q) params.set("q", query.q)
  if (query.scheduleType) params.set("scheduleType", query.scheduleType)
  const payload = await mobileApi<{ routes: TransportRouteListItem[]; pagination: PaginationMeta }>(
    `/v1/mobile/portal/transport/routes?${params.toString()}`,
    { schoolCode, accessToken },
  )
  return { ...payload, routes: asArray(payload.routes) }
}

export async function fetchTransportRoute(schoolCode: string, accessToken: string, routeId: string) {
  return mobileApi<{ route: TransportRouteDetail }>(`/v1/mobile/portal/transport/routes/${routeId}`, {
    schoolCode,
    accessToken,
  })
}

export type TransportAssignmentResponse = {
  academicYear: { id: string; name: string }
  assignment: {
    id: string
    route: TransportRouteDetail
    pickupStop: {
      stopName: string
      arrivalTime: string
      arrivalTimeDisplay: string
      landmark: string | null
    } | null
    dropStop: {
      stopName: string
      arrivalTime: string
      arrivalTimeDisplay: string
      landmark: string | null
    } | null
    remarks: string | null
    assignedAt: string
  } | null
}

export async function fetchTransportAssignment(schoolCode: string, accessToken: string) {
  return mobileApi<TransportAssignmentResponse>("/v1/mobile/portal/transport/assignment", {
    schoolCode,
    accessToken,
  })
}

export type TransportTrackingScheduleType = "morning_pickup" | "afternoon_drop"

export type TransportTrackingStop = {
  id: string
  stopName: string
  sequence: number
  arrivalTime: string
  arrivalTimeDisplay?: string
  latitude?: number | null
  longitude?: number | null
}

export type TransportTrackingTrip = {
  id: string
  status: string
  scheduleType: TransportTrackingScheduleType
  lastGpsAt: string | null
  latestLocation: { latitude: number; longitude: number; recordedAt?: string } | null
  stopEvents: { stopId: string; eventType: string; recordedAt?: string }[]
  vehicleType?: string | null
  vehicleRegistration?: string | null
}

export type TransportTrackingResponse = {
  tracking: {
    timeZone?: string
    assignment: TransportAssignmentResponse
    trip: TransportTrackingTrip | null
    stops: TransportTrackingStop[]
  } | null
}

export async function fetchTransportTracking(
  schoolCode: string,
  accessToken: string,
  scheduleType: TransportTrackingScheduleType,
) {
  return mobileApi<TransportTrackingResponse>(
    `/v1/mobile/portal/transport/tracking?scheduleType=${scheduleType}`,
    { schoolCode, accessToken },
  )
}