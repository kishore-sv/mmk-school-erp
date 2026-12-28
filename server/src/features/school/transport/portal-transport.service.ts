import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { getActiveAcademicYear } from "../academic-years/academic-years.service"
import { contextStudentId, type PortalFeaturesUser } from "../portal-features/service"
import { getActiveAssignmentForStudent } from "./student-transport-assignments.service"
import { getRoute, listRoutes } from "./transport-routes.service"
import type { RouteListQuery } from "./transport.schemas"

export type PortalTransportListQuery = {
  page: number
  pageSize: number
  q?: string
  scheduleType?: RouteListQuery["scheduleType"]
}

export type PortalTransportRouteListItem = {
  id: string
  routeCode: string
  routeName: string
  driverName: string | null
  vehicleRegistration: string | null
  vehicleType: string | null
  stopCount: number
  scheduleSummary: string
}

export type PortalTransportRouteDetail = {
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

export async function listPortalTransportRoutes(school: ResolvedSchool, query: PortalTransportListQuery) {
  const result = await listRoutes(school, {
    page: query.page,
    pageSize: query.pageSize,
    q: query.q,
    scheduleType: query.scheduleType,
    status: "active",
  })

  const routes: PortalTransportRouteListItem[] = result.routes.map((row) => ({
    id: row.id,
    routeCode: row.routeCode,
    routeName: row.routeName,
    driverName: row.driverName,
    vehicleRegistration: row.vehicleRegistration,
    vehicleType: row.vehicleType ?? null,
    stopCount: row.stopCount,
    scheduleSummary: row.scheduleSummary,
  }))

  return {
    routes,
    pagination: result.pagination,
  }
}

export async function getPortalStudentTransportAssignment(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: { selectedStudentId: string | null },
) {
  if (user.role !== "student" && user.role !== "parent") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to student transport.")
  }
  const year = await getActiveAcademicYear(school.id)
  if (!year) {
    throw new ApiError(404, "NO_ACTIVE_YEAR", "No active academic year is set for this school.")
  }
  const studentId = contextStudentId(user, session)
  return getActiveAssignmentForStudent(school, year.id, studentId, year.name)
}

export async function getPortalTransportRoute(school: ResolvedSchool, routeId: string) {
  const { route } = await getRoute(school, routeId)
  if (route.status !== "active") {
    throw new ApiError(404, "NOT_FOUND", "The route was not found.")
  }
  const vehicle =
    route.vehicle?.status === "active"
      ? {
          registrationNumber: route.vehicle.registrationNumber,
          vehicleName: route.vehicle.vehicleName,
          vehicleType: route.vehicle.vehicleType,
          seatingCapacity: route.vehicle.seatingCapacity,
        }
      : null

  const detail: PortalTransportRouteDetail = {
    id: route.id,
    routeCode: route.routeCode,
    routeName: route.routeName,
    description: route.description,
    driverName: route.driverName,
    driverMobile: route.driverMobile,
    vehicle,
    schedules: route.schedules.map((schedule) => ({
      scheduleType: schedule.scheduleType,
      stops: schedule.stops.map((stop) => ({
        sequence: stop.sequence,
        stopName: stop.stopName,
        arrivalTime: stop.arrivalTime,
        arrivalTimeDisplay: stop.arrivalTimeDisplay,
        landmark: stop.landmark,
      })),
    })),
    scheduleSummary: route.scheduleSummary,
    stopCount: route.stopCount,
  }
  return { route: detail }
}