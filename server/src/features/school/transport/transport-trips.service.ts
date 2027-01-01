import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  transportLocationSamples,
  transportRouteSchedules,
  transportRouteStops,
  transportRoutes,
  transportTripStatusEvents,
  transportTripStopEvents,
  transportTrips,
  transportVehicles,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import {
  TRANSPORT_LOCATION_TTL_SECONDS,
  transportTripStateKey,
  transportVehicleLocationKey,
} from "./transport-redis-keys"
import { transportRedis } from "./transport-redis"
import { formatArrivalTime12 } from "./transport-time"
import { haversineMeters, validateGpsPayload } from "./transport-gps.validation"
import { detectStopProgress } from "./transport-stop-detection"
import { emitSchoolTransport } from "../../realtime/realtime.emit"
import { RealtimeEvents } from "../../../realtime/protocol"

export function schoolLocalDateString(timezone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(now)
}

function addCalendarDays(isoDate: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) {
    return isoDate
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() + deltaDays)
  return date.toISOString().slice(0, 10)
}

const SCHEDULE_TYPE_ORDER = { morning_pickup: 0, afternoon_drop: 1 } as const

export async function listDriverTripHistory(
  school: ResolvedSchool,
  driverId: string,
  query: { days?: number },
) {
  const days = Math.min(Math.max(query.days ?? 30, 1), 90)
  const toDate = schoolLocalDateString(school.timezone)
  const fromDate = addCalendarDays(toDate, -(days - 1))

  const rows = await getDb()
    .select({
      id: transportTrips.id,
      tripDate: transportTrips.tripDate,
      scheduleType: transportTrips.scheduleType,
      status: transportTrips.status,
      startedAt: transportTrips.startedAt,
      endedAt: transportTrips.endedAt,
      lastGpsAt: transportTrips.lastGpsAt,
      routeName: transportRoutes.routeName,
      routeCode: transportRoutes.routeCode,
      vehicleRegistration: transportVehicles.registrationNumber,
      vehicleName: transportVehicles.vehicleName,
      vehicleType: transportVehicles.vehicleType,
    })
    .from(transportTrips)
    .innerJoin(transportRoutes, eq(transportRoutes.id, transportTrips.routeId))
    .innerJoin(transportVehicles, eq(transportVehicles.id, transportTrips.vehicleId))
    .where(
      and(
        eq(transportTrips.schoolId, school.id),
        eq(transportTrips.driverId, driverId),
        gte(transportTrips.tripDate, fromDate),
        lte(transportTrips.tripDate, toDate),
      ),
    )
    .orderBy(desc(transportTrips.tripDate), desc(transportTrips.updatedAt))

  const trips = rows
    .map((row) => ({
      id: row.id,
      tripDate: row.tripDate,
      scheduleType: row.scheduleType,
      status: row.status,
      startedAt: row.startedAt?.toISOString() ?? null,
      endedAt: row.endedAt?.toISOString() ?? null,
      lastGpsAt: row.lastGpsAt?.toISOString() ?? null,
      routeName: row.routeName,
      routeCode: row.routeCode,
      vehicleRegistration: row.vehicleRegistration,
      vehicleName: row.vehicleName,
      vehicleType: row.vehicleType,
    }))
    .sort((a, b) => {
      if (a.tripDate !== b.tripDate) {
        return b.tripDate.localeCompare(a.tripDate)
      }
      const orderA = SCHEDULE_TYPE_ORDER[a.scheduleType as keyof typeof SCHEDULE_TYPE_ORDER] ?? 9
      const orderB = SCHEDULE_TYPE_ORDER[b.scheduleType as keyof typeof SCHEDULE_TYPE_ORDER] ?? 9
      return orderA - orderB
    })

  return { trips, fromDate, toDate }
}

const GEOFENCE_RADIUS_M = 100
const SAMPLE_MIN_INTERVAL_MS = 15_000

async function recordStatusEvent(
  schoolId: string,
  tripId: string,
  fromStatus: string | null,
  toStatus: string,
  note?: string | null,
  actorAdminId?: string | null,
) {
  await getDb().insert(transportTripStatusEvents).values({
    schoolId,
    tripId,
    fromStatus: fromStatus as typeof transportTrips.$inferSelect.status | null,
    toStatus: toStatus as typeof transportTrips.$inferSelect.status,
    note: note ?? null,
    actorAdminId: actorAdminId ?? null,
  })
}

export async function loadDriverAssignment(schoolId: string, driverId: string) {
  const [route] = await getDb()
    .select()
    .from(transportRoutes)
    .where(
      and(
        eq(transportRoutes.schoolId, schoolId),
        eq(transportRoutes.driverId, driverId),
        eq(transportRoutes.status, "active"),
      ),
    )
    .limit(1)
  if (!route?.vehicleId) {
    return null
  }
  const [vehicle] = await getDb()
    .select()
    .from(transportVehicles)
    .where(and(eq(transportVehicles.schoolId, schoolId), eq(transportVehicles.id, route.vehicleId)))
    .limit(1)
  if (!vehicle || vehicle.status !== "active") {
    return null
  }
  const schedules = await loadRouteSchedules(schoolId, route.id)
  return { route, vehicle, schedules }
}

async function loadRouteSchedules(schoolId: string, routeId: string) {
  const db = getDb()
  const scheduleRows = await db
    .select()
    .from(transportRouteSchedules)
    .where(
      and(
        eq(transportRouteSchedules.schoolId, schoolId),
        eq(transportRouteSchedules.routeId, routeId),
        eq(transportRouteSchedules.status, "active"),
      ),
    )
  const result = []
  for (const schedule of scheduleRows) {
    const stops = await db
      .select()
      .from(transportRouteStops)
      .where(eq(transportRouteStops.scheduleId, schedule.id))
      .orderBy(asc(transportRouteStops.sequence))
    result.push({ ...schedule, stops })
  }
  return result
}

export async function driverAssignmentPayload(school: ResolvedSchool, driverId: string) {
  const assignment = await loadDriverAssignment(school.id, driverId)
  if (!assignment) {
    return { assignment: null }
  }
  const { route, vehicle, schedules } = assignment
  return {
    assignment: {
      route: {
        id: route.id,
        routeName: route.routeName,
        routeCode: route.routeCode,
      },
      vehicle: {
        id: vehicle.id,
        registrationNumber: vehicle.registrationNumber,
        vehicleName: vehicle.vehicleName,
        vehicleType: vehicle.vehicleType,
      },
      schedules: schedules.map((s) => ({
        scheduleType: s.scheduleType,
        stops: s.stops.map((stop) => ({
          id: stop.id,
          stopName: stop.stopName,
          sequence: stop.sequence,
          arrivalTime: stop.arrivalTime,
          arrivalTimeDisplay: formatArrivalTime12(stop.arrivalTime),
          landmark: stop.landmark,
          latitude: stop.latitude,
          longitude: stop.longitude,
        })),
      })),
    },
    school: { code: school.schoolCode, name: school.name },
  }
}

export async function prepareTrip(
  school: ResolvedSchool,
  driverId: string,
  scheduleType: "morning_pickup" | "afternoon_drop",
) {
  const assignment = await loadDriverAssignment(school.id, driverId)
  if (!assignment) {
    throw new ApiError(409, "NO_ASSIGNMENT", "No active vehicle and route are assigned to this driver.")
  }
  const schedule = assignment.schedules.find((s) => s.scheduleType === scheduleType)
  if (!schedule) {
    throw new ApiError(400, "VALIDATION_ERROR", "This route does not include the selected journey.")
  }
  const missingCoords = schedule.stops.filter((s) => s.latitude == null || s.longitude == null)
  if (missingCoords.length > 0) {
    throw new ApiError(
      409,
      "STOPS_NOT_GEOCODED",
      "Some stops are missing GPS coordinates. Ask the school to update the route stops before starting a trip.",
    )
  }

  const tripDate = schoolLocalDateString(school.timezone)
  const db = getDb()

  const [completed] = await db
    .select({ id: transportTrips.id })
    .from(transportTrips)
    .where(
      and(
        eq(transportTrips.schoolId, school.id),
        eq(transportTrips.driverId, driverId),
        eq(transportTrips.scheduleType, scheduleType),
        eq(transportTrips.tripDate, tripDate),
        eq(transportTrips.status, "completed"),
      ),
    )
    .limit(1)
  if (completed) {
    throw new ApiError(409, "TRIP_ALREADY_COMPLETED", "This journey is already completed for today.")
  }

  const [existing] = await db
    .select()
    .from(transportTrips)
    .where(
      and(
        eq(transportTrips.schoolId, school.id),
        eq(transportTrips.driverId, driverId),
        eq(transportTrips.scheduleType, scheduleType),
        eq(transportTrips.tripDate, tripDate),
        inArray(transportTrips.status, ["ready", "active", "paused"]),
      ),
    )
    .limit(1)

  if (existing) {
    return { trip: publicTrip(existing) }
  }

  const [trip] = await db
    .insert(transportTrips)
    .values({
      schoolId: school.id,
      driverId,
      vehicleId: assignment.vehicle.id,
      routeId: assignment.route.id,
      scheduleType,
      tripDate,
      status: "ready",
    })
    .returning()
  if (!trip) {
    throw new ApiError(500, "INTERNAL_ERROR", "The trip could not be prepared.")
  }
  await recordStatusEvent(school.id, trip.id, null, "ready")
  return { trip: publicTrip(trip) }
}

function publicTrip(row: typeof transportTrips.$inferSelect) {
  return {
    id: row.id,
    scheduleType: row.scheduleType,
    tripDate: row.tripDate,
    status: row.status,
    startedAt: row.startedAt?.toISOString() ?? null,
    endedAt: row.endedAt?.toISOString() ?? null,
    lastGpsAt: row.lastGpsAt?.toISOString() ?? null,
    vehicleId: row.vehicleId,
    routeId: row.routeId,
  }
}

export async function startTrip(school: ResolvedSchool, driverId: string, tripId: string) {
  const db = getDb()
  const [trip] = await db
    .select()
    .from(transportTrips)
    .where(
      and(eq(transportTrips.schoolId, school.id), eq(transportTrips.id, tripId), eq(transportTrips.driverId, driverId)),
    )
    .limit(1)
  if (!trip) {
    throw new ApiError(404, "NOT_FOUND", "Trip was not found.")
  }
  if (trip.status === "completed" || trip.status === "cancelled") {
    throw new ApiError(409, "TRIP_CLOSED", "This trip cannot be started.")
  }
  if (trip.status === "active") {
    return { trip: publicTrip(trip) }
  }
  if (trip.status !== "ready" && trip.status !== "paused") {
    throw new ApiError(409, "TRIP_INVALID_STATE", "Prepare the trip before starting.")
  }

  const now = new Date()
  const [updated] = await db
    .update(transportTrips)
    .set({
      status: "active",
      startedAt: trip.startedAt ?? now,
      updatedAt: now,
    })
    .where(eq(transportTrips.id, tripId))
    .returning()
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "The trip could not be started.")
  }
  await recordStatusEvent(school.id, tripId, trip.status, "active")
  return { trip: publicTrip(updated) }
}

export async function pauseTrip(school: ResolvedSchool, driverId: string, tripId: string) {
  return transitionTrip(school, driverId, tripId, "active", "paused")
}

export async function resumeTrip(school: ResolvedSchool, driverId: string, tripId: string) {
  return transitionTrip(school, driverId, tripId, "paused", "active")
}

async function transitionTrip(
  school: ResolvedSchool,
  driverId: string,
  tripId: string,
  from: typeof transportTrips.$inferSelect.status,
  to: typeof transportTrips.$inferSelect.status,
) {
  const db = getDb()
  const [trip] = await db
    .select()
    .from(transportTrips)
    .where(
      and(eq(transportTrips.schoolId, school.id), eq(transportTrips.id, tripId), eq(transportTrips.driverId, driverId)),
    )
    .limit(1)
  if (!trip) {
    throw new ApiError(404, "NOT_FOUND", "Trip was not found.")
  }
  if (trip.status === to) {
    return { trip: publicTrip(trip) }
  }
  if (trip.status !== from) {
    throw new ApiError(409, "TRIP_INVALID_STATE", "This action is not allowed in the current trip state.")
  }
  const [updated] = await db
    .update(transportTrips)
    .set({ status: to, updatedAt: new Date() })
    .where(eq(transportTrips.id, tripId))
    .returning()
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "The trip could not be updated.")
  }
  await recordStatusEvent(school.id, tripId, from, to)
  return { trip: publicTrip(updated) }
}

export async function endTrip(school: ResolvedSchool, driverId: string, tripId: string) {
  const db = getDb()
  const [trip] = await db
    .select()
    .from(transportTrips)
    .where(
      and(eq(transportTrips.schoolId, school.id), eq(transportTrips.id, tripId), eq(transportTrips.driverId, driverId)),
    )
    .limit(1)
  if (!trip) {
    throw new ApiError(404, "NOT_FOUND", "Trip was not found.")
  }
  if (trip.status === "completed") {
    return { trip: publicTrip(trip) }
  }
  if (!["active", "paused", "ready"].includes(trip.status)) {
    throw new ApiError(409, "TRIP_INVALID_STATE", "This trip cannot be ended.")
  }
  const now = new Date()
  const [updated] = await db
    .update(transportTrips)
    .set({ status: "completed", endedAt: now, updatedAt: now })
    .where(eq(transportTrips.id, tripId))
    .returning()
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "The trip could not be ended.")
  }
  await recordStatusEvent(school.id, tripId, trip.status, "completed")
  const redis = transportRedis()
  await redis.del(transportVehicleLocationKey(trip.vehicleId))
  await redis.del(transportTripStateKey(tripId))
  return { trip: publicTrip(updated) }
}

export async function getActiveDriverTrip(school: ResolvedSchool, driverId: string) {
  const [trip] = await getDb()
    .select()
    .from(transportTrips)
    .where(
      and(
        eq(transportTrips.schoolId, school.id),
        eq(transportTrips.driverId, driverId),
        inArray(transportTrips.status, ["ready", "active", "paused"]),
      ),
    )
    .orderBy(desc(transportTrips.updatedAt))
    .limit(1)
  return { trip: trip ? publicTrip(trip) : null }
}

export async function getDriverCompletedTripsToday(school: ResolvedSchool, driverId: string) {
  const tripDate = schoolLocalDateString(school.timezone)
  const rows = await getDb()
    .select({
      scheduleType: transportTrips.scheduleType,
      startedAt: transportTrips.startedAt,
      endedAt: transportTrips.endedAt,
    })
    .from(transportTrips)
    .where(
      and(
        eq(transportTrips.schoolId, school.id),
        eq(transportTrips.driverId, driverId),
        eq(transportTrips.tripDate, tripDate),
        eq(transportTrips.status, "completed"),
      ),
    )

  const completedTripsToday: Record<
    string,
    { startedAt: string | null; endedAt: string | null }
  > = {}
  for (const row of rows) {
    completedTripsToday[row.scheduleType] = {
      startedAt: row.startedAt?.toISOString() ?? null,
      endedAt: row.endedAt?.toISOString() ?? null,
    }
  }
  return completedTripsToday
}

type LocationInput = {
  latitude: number
  longitude: number
  accuracyMeters?: number | null
  speedMps?: number | null
  headingDegrees?: number | null
  recordedAt: string
}

export async function ingestTripLocations(
  school: ResolvedSchool,
  driverId: string,
  tripId: string,
  locations: LocationInput[],
) {
  if (locations.length === 0) {
    return { accepted: 0 }
  }
  const db = getDb()
  const [trip] = await db
    .select()
    .from(transportTrips)
    .where(
      and(eq(transportTrips.schoolId, school.id), eq(transportTrips.id, tripId), eq(transportTrips.driverId, driverId)),
    )
    .limit(1)
  if (!trip) {
    throw new ApiError(404, "NOT_FOUND", "Trip was not found.")
  }
  if (trip.status !== "active" && trip.status !== "paused") {
    throw new ApiError(409, "TRIP_NOT_TRACKING", "GPS updates are only accepted during an active trip.")
  }

  const scheduleRows = await loadRouteSchedules(school.id, trip.routeId)
  const schedule = scheduleRows.find((s) => s.scheduleType === trip.scheduleType)
  if (!schedule) {
    throw new ApiError(500, "INTERNAL_ERROR", "Trip schedule was not found.")
  }

  const redis = transportRedis()
  let accepted = 0
  let lastRecordedAt: Date | null = null

  for (const raw of locations) {
    const validated = validateGpsPayload(raw)
    if (!validated) {
      continue
    }
    if (trip.lastGpsAt && validated.recordedAt.getTime() <= trip.lastGpsAt.getTime()) {
      continue
    }

    const [lastSample] = await db
      .select()
      .from(transportLocationSamples)
      .where(eq(transportLocationSamples.tripId, tripId))
      .orderBy(desc(transportLocationSamples.recordedAt))
      .limit(1)

    if (lastSample) {
      const elapsed = validated.recordedAt.getTime() - lastSample.recordedAt.getTime()
      const moved = haversineMeters(
        lastSample.latitude,
        lastSample.longitude,
        validated.latitude,
        validated.longitude,
      )
      if (elapsed < SAMPLE_MIN_INTERVAL_MS && moved < 5) {
        continue
      }
    }

    await db.insert(transportLocationSamples).values({
      schoolId: school.id,
      tripId,
      latitude: validated.latitude,
      longitude: validated.longitude,
      accuracyMeters: validated.accuracyMeters,
      speedMps: validated.speedMps,
      headingDegrees: validated.headingDegrees,
      recordedAt: validated.recordedAt,
      lowAccuracy: validated.lowAccuracy,
    })

    await detectStopProgress({
      schoolId: school.id,
      tripId,
      scheduleStops: schedule.stops,
      latitude: validated.latitude,
      longitude: validated.longitude,
      radiusMeters: GEOFENCE_RADIUS_M,
      recordedAt: validated.recordedAt,
    })

    const payload = JSON.stringify({
      tripId,
      vehicleId: trip.vehicleId,
      latitude: validated.latitude,
      longitude: validated.longitude,
      accuracyMeters: validated.accuracyMeters,
      recordedAt: validated.recordedAt.toISOString(),
    })
    await redis.set(transportVehicleLocationKey(trip.vehicleId), payload)
    await redis.expire(transportVehicleLocationKey(trip.vehicleId), TRANSPORT_LOCATION_TTL_SECONDS)

    emitSchoolTransport(school.id, RealtimeEvents.transportLocationUpdated, {
      tripId,
      vehicleId: trip.vehicleId,
      latitude: validated.latitude,
      longitude: validated.longitude,
      recordedAt: validated.recordedAt.toISOString(),
    })

    lastRecordedAt = validated.recordedAt
    accepted += 1
  }

  if (lastRecordedAt) {
    await db
      .update(transportTrips)
      .set({ lastGpsAt: lastRecordedAt, updatedAt: new Date() })
      .where(eq(transportTrips.id, tripId))
  }

  return { accepted }
}

export async function listTrackingTrips(
  school: ResolvedSchool,
  query: {
    page: number
    pageSize: number
    status?: string
    tripDate?: string
    vehicleId?: string
    driverId?: string
    routeId?: string
    scheduleType?: string
  },
) {
  const db = getDb()
  const conditions = [eq(transportTrips.schoolId, school.id)]
  if (query.status) {
    conditions.push(eq(transportTrips.status, query.status as typeof transportTrips.$inferSelect.status))
  }
  if (query.tripDate) {
    conditions.push(eq(transportTrips.tripDate, query.tripDate))
  }
  if (query.vehicleId) {
    conditions.push(eq(transportTrips.vehicleId, query.vehicleId))
  }
  if (query.driverId) {
    conditions.push(eq(transportTrips.driverId, query.driverId))
  }
  if (query.routeId) {
    conditions.push(eq(transportTrips.routeId, query.routeId))
  }
  if (query.scheduleType) {
    conditions.push(
      eq(transportTrips.scheduleType, query.scheduleType as typeof transportTrips.$inferSelect.scheduleType),
    )
  }

  const where = and(...conditions)
  const offset = (query.page - 1) * query.pageSize
  const [countRow] = await db.select({ total: sql<number>`count(*)::int` }).from(transportTrips).where(where)
  const rows = await db
    .select()
    .from(transportTrips)
    .where(where)
    .orderBy(desc(transportTrips.updatedAt))
    .limit(query.pageSize)
    .offset(offset)

  const trips = []
  for (const row of rows) {
    trips.push(await enrichTripRow(school.id, row))
  }

  const total = countRow?.total ?? 0
  return {
    trips,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.pageSize),
    },
  }
}

async function enrichTripRow(schoolId: string, row: typeof transportTrips.$inferSelect) {
  const db = getDb()
  const [route] = await db
    .select({ routeName: transportRoutes.routeName, routeCode: transportRoutes.routeCode })
    .from(transportRoutes)
    .where(eq(transportRoutes.id, row.routeId))
    .limit(1)
  const [vehicle] = await db
    .select({
      registrationNumber: transportVehicles.registrationNumber,
      vehicleName: transportVehicles.vehicleName,
      vehicleType: transportVehicles.vehicleType,
    })
    .from(transportVehicles)
    .where(eq(transportVehicles.id, row.vehicleId))
    .limit(1)

  const stopEvents = await db
    .select()
    .from(transportTripStopEvents)
    .where(eq(transportTripStopEvents.tripId, row.id))
    .orderBy(asc(transportTripStopEvents.recordedAt))

  const redis = transportRedis()
  const locationRaw = await redis.get(transportVehicleLocationKey(row.vehicleId))
  const latestLocation = locationRaw ? JSON.parse(locationRaw) : null

  return {
    ...publicTrip(row),
    routeName: route?.routeName ?? null,
    routeCode: route?.routeCode ?? null,
    vehicleRegistration: vehicle?.registrationNumber ?? null,
    vehicleName: vehicle?.vehicleName ?? null,
    vehicleType: vehicle?.vehicleType ?? null,
    stopEvents: stopEvents.map((e) => ({
      stopId: e.stopId,
      eventType: e.eventType,
      recordedAt: e.recordedAt.toISOString(),
    })),
    latestLocation,
  }
}

export async function getTrackingTripDetail(school: ResolvedSchool, tripId: string) {
  const [row] = await getDb()
    .select()
    .from(transportTrips)
    .where(and(eq(transportTrips.schoolId, school.id), eq(transportTrips.id, tripId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Trip was not found.")
  }
  const detail = await enrichTripRow(school.id, row)
  const schedules = await loadRouteSchedules(school.id, row.routeId)
  const schedule = schedules.find((s) => s.scheduleType === row.scheduleType)
  return {
    trip: detail,
    stops:
      schedule?.stops.map((s) => ({
        id: s.id,
        stopName: s.stopName,
        sequence: s.sequence,
        arrivalTime: s.arrivalTime,
        arrivalTimeDisplay: formatArrivalTime12(s.arrivalTime),
        latitude: s.latitude,
        longitude: s.longitude,
      })) ?? [],
  }
}

export async function resolveInterruptedTrip(
  school: ResolvedSchool,
  adminId: string,
  tripId: string,
  body: { resolution: "completed" | "cancelled"; note: string },
) {
  const db = getDb()
  const [trip] = await db
    .select()
    .from(transportTrips)
    .where(and(eq(transportTrips.schoolId, school.id), eq(transportTrips.id, tripId)))
    .limit(1)
  if (!trip) {
    throw new ApiError(404, "NOT_FOUND", "Trip was not found.")
  }
  if (!["interrupted", "active", "paused"].includes(trip.status)) {
    throw new ApiError(409, "TRIP_INVALID_STATE", "This trip does not require resolution.")
  }
  const toStatus = body.resolution === "completed" ? "completed" : "cancelled"
  const now = new Date()
  const [updated] = await db
    .update(transportTrips)
    .set({
      status: toStatus,
      endedAt: now,
      interruptReason: body.note,
      updatedAt: now,
    })
    .where(eq(transportTrips.id, tripId))
    .returning()
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "The trip could not be resolved.")
  }
  await recordStatusEvent(school.id, tripId, trip.status, toStatus, body.note, adminId)
  const { transportAdminTripActions } = await import("../../../db/schema")
  await db.insert(transportAdminTripActions).values({
    schoolId: school.id,
    tripId,
    action: "resolve_interrupted",
    payload: body.note,
    adminAccountId: adminId,
  })
  return { trip: publicTrip(updated) }
}