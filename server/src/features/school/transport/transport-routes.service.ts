import { and, asc, count, eq, ilike, inArray, or, sql } from "drizzle-orm"

import { getDb, type DbExecutor } from "../../../db"
import {
  transportRouteSchedules,
  transportRouteStops,
  transportRoutes,
  transportVehicles,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { mapKnownRequestError } from "../../../lib/map-request-error"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { normalizeRouteCode, suggestRouteCode } from "./transport-normalize"
import type { RouteCreate, RouteListQuery, RouteScheduleInput, RouteUpdate } from "./transport.schemas"
import { assertActiveVehicleAssignable } from "./transport-vehicles.service"
import { assetUrl } from "../../../storage/asset-url"
import {
  formatArrivalTime12,
  normalizeArrivalTimeForStorage,
  scheduleWindowFromStops,
  scheduleWindowsOverlap,
  validateStopTimesInSequence,
} from "./transport-time"
import { verifyTransportDriverPhotoUpload } from "./transport-driver-photos.service"
import {
  assertNoActiveTripForDriverOrVehicle,
  getDriverPortalSummary,
  provisionDriverPortalAccount,
  upsertDriverForRoute,
} from "./transport-drivers.service"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

const STOP_SEQUENCE_STAGING_OFFSET = 10_000

type StopPublic = {
  id: string
  stopName: string
  arrivalTime: string
  arrivalTimeDisplay: string
  sequence: number
  landmark: string | null
  latitude: number | null
  longitude: number | null
}

type SchedulePublic = {
  id: string
  scheduleType: "morning_pickup" | "afternoon_drop"
  stops: StopPublic[]
}

function validateSchedulesPayload(schedules: RouteScheduleInput[], allowEqualStopTimes: boolean) {
  const types = new Set<string>()
  for (const schedule of schedules) {
    if (types.has(schedule.scheduleType)) {
      throw new ApiError(400, "VALIDATION_ERROR", "Each route can have only one morning and one afternoon schedule.")
    }
    types.add(schedule.scheduleType)
    const sequences = new Set<number>()
    for (const stop of schedule.stops) {
      if (sequences.has(stop.sequence)) {
        throw new ApiError(400, "VALIDATION_ERROR", "Stop sequence numbers must be unique within a schedule.")
      }
      sequences.add(stop.sequence)
    }
    const normalizedStops = schedule.stops.map((s) => ({
      sequence: s.sequence,
      stopName: s.stopName,
      arrivalTime: normalizeArrivalTimeForStorage(s.arrivalTime),
    }))
    const timeIssue = validateStopTimesInSequence(normalizedStops, allowEqualStopTimes ?? false)
    if (timeIssue) {
      throw new ApiError(
        400,
        "STOP_TIME_ORDER",
        `${timeIssue.stopName} (stop ${timeIssue.sequence}) is scheduled at ${formatArrivalTime12(timeIssue.arrivalTime)} but appears after ${timeIssue.previousStopName} (stop ${timeIssue.previousSequence}) at ${formatArrivalTime12(timeIssue.previousArrivalTime)}.`,
      )
    }
  }
}

async function assertNoVehicleScheduleOverlap(
  schoolId: string,
  vehicleId: string,
  schedules: RouteScheduleInput[],
  excludeRouteId?: string,
) {
  const db = getDb()
  const others = await db
    .select({
      routeId: transportRoutes.id,
      routeName: transportRoutes.routeName,
      routeCode: transportRoutes.routeCode,
    })
    .from(transportRoutes)
    .where(
      and(
        eq(transportRoutes.schoolId, schoolId),
        eq(transportRoutes.vehicleId, vehicleId),
        eq(transportRoutes.status, "active"),
        excludeRouteId ? sql`${transportRoutes.id} <> ${excludeRouteId}` : sql`true`,
      ),
    )

  if (others.length === 0) {
    return
  }

  const newWindows = schedules.map((s) => ({
    type: s.scheduleType,
    window: scheduleWindowFromStops(
      s.stops.map((stop) => ({ arrivalTime: normalizeArrivalTimeForStorage(stop.arrivalTime) })),
    ),
  }))

  for (const other of others) {
    const existingSchedules = await db
      .select({ id: transportRouteSchedules.id, scheduleType: transportRouteSchedules.scheduleType })
      .from(transportRouteSchedules)
      .where(
        and(
          eq(transportRouteSchedules.schoolId, schoolId),
          eq(transportRouteSchedules.routeId, other.routeId),
          eq(transportRouteSchedules.status, "active"),
        ),
      )
    for (const existing of existingSchedules) {
      const stops = await db
        .select({ arrivalTime: transportRouteStops.arrivalTime })
        .from(transportRouteStops)
        .where(eq(transportRouteStops.scheduleId, existing.id))
      const existingWindow = scheduleWindowFromStops(stops)
      if (!existingWindow) {
        continue
      }
      for (const candidate of newWindows) {
        if (!candidate.window) {
          continue
        }
        if (scheduleWindowsOverlap(candidate.window, existingWindow)) {
          throw new ApiError(
            409,
            "VEHICLE_CONFLICT",
            `Vehicle is already assigned to active route ${other.routeName} (${other.routeCode}) with overlapping ${existing.scheduleType.replace("_", " ")} timings.`,
          )
        }
      }
    }
  }
}

async function getRouteRow(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(transportRoutes)
    .where(and(eq(transportRoutes.schoolId, schoolId), eq(transportRoutes.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The route was not found.")
  }
  return row
}

async function loadSchedulesForRoute(schoolId: string, routeId: string): Promise<SchedulePublic[]> {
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
    .orderBy(asc(transportRouteSchedules.scheduleType))

  const schedules: SchedulePublic[] = []
  for (const schedule of scheduleRows) {
    const stopRows = await db
      .select()
      .from(transportRouteStops)
      .where(eq(transportRouteStops.scheduleId, schedule.id))
      .orderBy(asc(transportRouteStops.sequence))
    schedules.push({
      id: schedule.id,
      scheduleType: schedule.scheduleType,
      stops: stopRows.map((stop) => ({
        id: stop.id,
        stopName: stop.stopName,
        arrivalTime: stop.arrivalTime,
        arrivalTimeDisplay: formatArrivalTime12(stop.arrivalTime),
        sequence: stop.sequence,
        landmark: stop.landmark,
        latitude: stop.latitude,
        longitude: stop.longitude,
      })),
    })
  }
  return schedules
}

async function vehicleSummary(schoolId: string, vehicleId: string | null) {
  if (!vehicleId) {
    return null
  }
  const [row] = await getDb()
    .select()
    .from(transportVehicles)
    .where(and(eq(transportVehicles.schoolId, schoolId), eq(transportVehicles.id, vehicleId)))
    .limit(1)
  if (!row) {
    return null
  }
  return {
    id: row.id,
    registrationNumber: row.registrationNumber,
    vehicleName: row.vehicleName,
    vehicleType: row.vehicleType,
    seatingCapacity: row.seatingCapacity,
    status: row.status,
  }
}

function scheduleSummaryLabel(types: ("morning_pickup" | "afternoon_drop")[]) {
  const morning = types.includes("morning_pickup")
  const afternoon = types.includes("afternoon_drop")
  if (morning && afternoon) {
    return "both"
  }
  if (morning) {
    return "morning"
  }
  if (afternoon) {
    return "afternoon"
  }
  return "none"
}

async function toRouteDetail(schoolId: string, row: typeof transportRoutes.$inferSelect) {
  const schedules = await loadSchedulesForRoute(schoolId, row.id)
  const stopCount = schedules.reduce((sum, s) => sum + s.stops.length, 0)
  return {
    id: row.id,
    routeCode: row.routeCode,
    routeName: row.routeName,
    description: row.description,
    status: row.status,
    driverName: row.driverName,
    driverMobile: row.driverMobile,
    driverPhotoUrl: await assetUrl(row.driverPhotoObjectKey),
    driverId: row.driverId,
    driverPortal: await getDriverPortalSummary(schoolId, row.driverId),
    vehicle: await vehicleSummary(schoolId, row.vehicleId),
    schedules,
    stopCount,
    scheduleSummary: scheduleSummaryLabel(schedules.map((s) => s.scheduleType)),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

type NormalizedRouteStop = {
  stopName: string
  landmark: string | null
  arrivalTime: string
  sequence: number
  latitude: number | null
  longitude: number | null
}

function normalizeRouteStop(stop: RouteScheduleInput["stops"][number]): NormalizedRouteStop {
  return {
    stopName: stop.stopName.trim(),
    landmark: stop.landmark?.trim() || null,
    arrivalTime: normalizeArrivalTimeForStorage(stop.arrivalTime),
    sequence: stop.sequence,
    latitude: stop.latitude ?? null,
    longitude: stop.longitude ?? null,
  }
}

function routeStopsMatchIdentity(
  existing: Pick<typeof transportRouteStops.$inferSelect, "stopName" | "arrivalTime" | "landmark">,
  incoming: NormalizedRouteStop,
) {
  return (
    existing.stopName === incoming.stopName &&
    existing.arrivalTime === incoming.arrivalTime &&
    (existing.landmark ?? null) === incoming.landmark
  )
}

/** Updates stops in place when possible so student pickup/drop stop IDs stay valid. */
async function syncStopsForSchedule(
  db: DbExecutor,
  schoolId: string,
  scheduleId: string,
  incomingStops: RouteScheduleInput["stops"],
) {
  const existingStops = await db
    .select()
    .from(transportRouteStops)
    .where(and(eq(transportRouteStops.schoolId, schoolId), eq(transportRouteStops.scheduleId, scheduleId)))
    .orderBy(asc(transportRouteStops.sequence))

  const incoming = incomingStops.map(normalizeRouteStop)
  const usedIds = new Set<string>()
  const matched: { id: string; fields: NormalizedRouteStop }[] = []
  const toInsert: NormalizedRouteStop[] = []

  for (const stop of incoming) {
    let match = existingStops.find((row) => !usedIds.has(row.id) && routeStopsMatchIdentity(row, stop))
    if (!match) {
      match = existingStops.find((row) => !usedIds.has(row.id) && row.sequence === stop.sequence)
    }
    if (match) {
      usedIds.add(match.id)
      matched.push({ id: match.id, fields: stop })
    } else {
      toInsert.push(stop)
    }
  }

  const toDelete = existingStops.filter((row) => !usedIds.has(row.id))

  for (let index = 0; index < matched.length; index += 1) {
    const row = matched[index]!
    await db
      .update(transportRouteStops)
      .set({ sequence: STOP_SEQUENCE_STAGING_OFFSET + index, updatedAt: new Date() })
      .where(eq(transportRouteStops.id, row.id))
  }

  for (const row of matched) {
    await db
      .update(transportRouteStops)
      .set({
        stopName: row.fields.stopName,
        landmark: row.fields.landmark,
        arrivalTime: row.fields.arrivalTime,
        sequence: row.fields.sequence,
        latitude: row.fields.latitude,
        longitude: row.fields.longitude,
        updatedAt: new Date(),
      })
      .where(eq(transportRouteStops.id, row.id))
  }

  if (toInsert.length > 0) {
    await db.insert(transportRouteStops).values(
      toInsert.map((stop) => ({
        schoolId,
        scheduleId,
        stopName: stop.stopName,
        landmark: stop.landmark,
        arrivalTime: stop.arrivalTime,
        sequence: stop.sequence,
        latitude: stop.latitude,
        longitude: stop.longitude,
      })),
    )
  }

  for (const row of toDelete) {
    await db.delete(transportRouteStops).where(eq(transportRouteStops.id, row.id))
  }
}

async function persistSchedules(
  db: DbExecutor,
  schoolId: string,
  routeId: string,
  schedules: RouteScheduleInput[],
) {
  const existingSchedules = await db
    .select()
    .from(transportRouteSchedules)
    .where(and(eq(transportRouteSchedules.schoolId, schoolId), eq(transportRouteSchedules.routeId, routeId)))

  const existingByType = new Map(existingSchedules.map((schedule) => [schedule.scheduleType, schedule]))
  const incomingTypes = new Set(schedules.map((schedule) => schedule.scheduleType))

  for (const existing of existingSchedules) {
    if (!incomingTypes.has(existing.scheduleType)) {
      await db.delete(transportRouteStops).where(eq(transportRouteStops.scheduleId, existing.id))
      await db.delete(transportRouteSchedules).where(eq(transportRouteSchedules.id, existing.id))
    }
  }

  for (const schedule of schedules) {
    let scheduleRow = existingByType.get(schedule.scheduleType)
    if (!scheduleRow) {
      const [inserted] = await db
        .insert(transportRouteSchedules)
        .values({
          schoolId,
          routeId,
          scheduleType: schedule.scheduleType,
          status: "active",
        })
        .returning()
      if (!inserted) {
        throw new ApiError(500, "INTERNAL_ERROR", "The route schedule could not be saved.")
      }
      scheduleRow = inserted
    }

    await syncStopsForSchedule(db, schoolId, scheduleRow.id, schedule.stops)
  }
}

export async function suggestRouteCodeForSchool(school: ResolvedSchool, routeName: string) {
  const base = suggestRouteCode(routeName)
  const db = getDb()
  let candidate = base
  let suffix = 1
  while (suffix < 1000) {
    const [existing] = await db
      .select({ id: transportRoutes.id })
      .from(transportRoutes)
      .where(and(eq(transportRoutes.schoolId, school.id), eq(transportRoutes.routeCode, candidate)))
      .limit(1)
    if (!existing) {
      return { suggestedCode: candidate }
    }
    suffix += 1
    candidate = `${base}_${suffix}`
  }
  return { suggestedCode: `${base}_${Date.now().toString(36).toUpperCase()}` }
}

export async function listRoutes(school: ResolvedSchool, query: RouteListQuery) {
  const db = getDb()
  const offset = (query.page - 1) * query.pageSize
  const conditions = [eq(transportRoutes.schoolId, school.id)]
  if (query.status) {
    conditions.push(eq(transportRoutes.status, query.status))
  } else {
    conditions.push(inArray(transportRoutes.status, ["active", "inactive"]))
  }
  if (query.vehicleId) {
    conditions.push(eq(transportRoutes.vehicleId, query.vehicleId))
  }
  if (query.q) {
    const pattern = `%${query.q.replace(/%/g, "\\%")}%`
    conditions.push(
      or(
        ilike(transportRoutes.routeName, pattern),
        ilike(transportRoutes.routeCode, pattern),
        ilike(transportRoutes.driverName, pattern),
        sql`exists (
          select 1 from transport_vehicles v
          where v.id = ${transportRoutes.vehicleId}
            and v.school_id = ${school.id}
            and v.registration_number ilike ${pattern}
        )`,
      )!,
    )
  }

  const where = and(...conditions)
  const [totalRow] = await db.select({ total: count() }).from(transportRoutes).where(where)
  let total = Number(totalRow?.total ?? 0)
  const rows = await db
    .select()
    .from(transportRoutes)
    .where(where)
    .orderBy(asc(transportRoutes.routeName))
    .limit(query.pageSize)
    .offset(offset)

  const items = []
  for (const row of rows) {
    const detail = await toRouteDetail(school.id, row)
    if (query.scheduleType) {
      const summary = detail.scheduleSummary
      if (query.scheduleType === "both" && summary !== "both") {
        continue
      }
      if (query.scheduleType === "morning_only" && summary !== "morning") {
        continue
      }
      if (query.scheduleType === "afternoon_only" && summary !== "afternoon") {
        continue
      }
      if (query.scheduleType === "morning_pickup" && !detail.schedules.some((s) => s.scheduleType === "morning_pickup")) {
        continue
      }
      if (query.scheduleType === "afternoon_drop" && !detail.schedules.some((s) => s.scheduleType === "afternoon_drop")) {
        continue
      }
    }
    const vehicleActive = detail.vehicle?.status === "active" ? detail.vehicle : null
    items.push({
      id: detail.id,
      routeCode: detail.routeCode,
      routeName: detail.routeName,
      status: detail.status,
      driverName: detail.driverName,
      driverMobile: detail.driverMobile,
      vehicleRegistration: vehicleActive?.registrationNumber ?? null,
      vehicleType: vehicleActive?.vehicleType ?? null,
      vehicleId: vehicleActive?.id ?? null,
      stopCount: detail.stopCount,
      scheduleSummary: detail.scheduleSummary,
    })
  }

  if (query.scheduleType) {
    total = items.length
  }

  return {
    routes: items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.pageSize),
    },
  }
}

export async function getRoute(school: ResolvedSchool, id: string) {
  const row = await getRouteRow(school.id, id)
  return { route: await toRouteDetail(school.id, row) }
}

export async function createRoute(
  school: ResolvedSchool,
  adminId: string,
  body: RouteCreate,
  meta: Meta,
) {
  validateSchedulesPayload(body.schedules, body.allowEqualStopTimes ?? false)
  const routeCode = normalizeRouteCode(body.routeCode)
  const vehicleId = body.vehicleId ?? null
  let driverPhotoObjectKey: string | null = null
  if (body.driverPhotoUploadId) {
    driverPhotoObjectKey = await verifyTransportDriverPhotoUpload(school.id, body.driverPhotoUploadId)
  }
  if (vehicleId) {
    await assertActiveVehicleAssignable(school.id, vehicleId)
    if (body.status === "active") {
      await assertNoVehicleScheduleOverlap(school.id, vehicleId, body.schedules)
    }
  }

  const db = getDb()
  try {
    const route = await db.transaction(async (tx) => {
      const driverId = await upsertDriverForRoute(tx, school.id, {
        name: body.driverName,
        mobile: body.driverMobile,
        photoObjectKey: driverPhotoObjectKey,
      })
      const driverMobile = body.driverMobile?.trim() || null
      const [row] = await tx
        .insert(transportRoutes)
        .values({
          schoolId: school.id,
          routeCode,
          routeName: body.routeName.trim(),
          description: body.description?.trim() || null,
          vehicleId,
          driverId,
          driverName: body.driverName?.trim() || null,
          driverMobile,
          driverPhotoObjectKey,
          status: body.status,
        })
        .returning()
      if (!row) {
        throw new ApiError(500, "INTERNAL_ERROR", "The route could not be created.")
      }
      await persistSchedules(tx, school.id, row.id, body.schedules)
      if (driverId && driverMobile) {
        await provisionDriverPortalAccount(tx, school.id, driverId, driverMobile, {
          enablePortalAccount: body.enableDriverPortalAccount ?? false,
          initialPassword: body.driverInitialPassword,
        })
      }
      return row
    })

    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "transport.route.create",
      entityType: "transport_route",
      entityId: route.id,
      afterData: { routeCode, routeName: body.routeName.trim() },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return { route: await toRouteDetail(school.id, route) }
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    const mapped = mapKnownRequestError(error)
    if (mapped) {
      throw mapped
    }
    throw error
  }
}

export async function updateRoute(
  school: ResolvedSchool,
  adminId: string,
  id: string,
  body: RouteUpdate,
  meta: Meta,
) {
  const current = await getRouteRow(school.id, id)
  if (current.status === "archived") {
    throw new ApiError(409, "ROUTE_ARCHIVED", "Archived routes cannot be edited.")
  }

  const nextStatus = body.status ?? current.status
  const nextVehicleId = body.vehicleId !== undefined ? body.vehicleId : current.vehicleId
  const schedules = body.schedules
  if (schedules) {
    validateSchedulesPayload(schedules, body.allowEqualStopTimes ?? false)
  }

  if (nextVehicleId) {
    await assertActiveVehicleAssignable(school.id, nextVehicleId)
  }
  const nextDriverMobile =
    body.driverMobile !== undefined ? body.driverMobile?.trim() || null : current.driverMobile
  const nextDriverName =
    body.driverName !== undefined ? body.driverName?.trim() || null : current.driverName

  await assertNoActiveTripForDriverOrVehicle(
    school.id,
    current.driverId,
    current.vehicleId ?? null,
    id,
  )

  if (nextVehicleId && nextStatus === "active") {
    const overlapSchedules =
      schedules ?? (await loadSchedulesForRoute(school.id, id)).map((s) => ({
        scheduleType: s.scheduleType,
        stops: s.stops.map((stop) => ({
          stopName: stop.stopName,
          arrivalTime: stop.arrivalTime,
          sequence: stop.sequence,
          landmark: stop.landmark ?? undefined,
        })),
      }))
    await assertNoVehicleScheduleOverlap(school.id, nextVehicleId, overlapSchedules, id)
  }

  let driverPhotoObjectKey = current.driverPhotoObjectKey
  if (body.driverPhotoUploadId !== undefined) {
    driverPhotoObjectKey = body.driverPhotoUploadId
      ? await verifyTransportDriverPhotoUpload(school.id, body.driverPhotoUploadId)
      : null
  }

  const db = getDb()
  try {
    const row = await db.transaction(async (tx) => {
      const driverId = await upsertDriverForRoute(tx, school.id, {
        name: nextDriverName,
        mobile: nextDriverMobile,
        photoObjectKey: driverPhotoObjectKey,
      })
      const [updated] = await tx
        .update(transportRoutes)
        .set({
          routeCode: body.routeCode !== undefined ? normalizeRouteCode(body.routeCode) : current.routeCode,
          routeName: body.routeName?.trim() ?? current.routeName,
          description:
            body.description !== undefined ? body.description?.trim() || null : current.description,
          status: nextStatus,
          vehicleId: nextVehicleId,
          driverId,
          driverName: nextDriverName,
          driverMobile: nextDriverMobile,
          driverPhotoObjectKey,
          updatedAt: new Date(),
        })
        .where(and(eq(transportRoutes.schoolId, school.id), eq(transportRoutes.id, id)))
        .returning()
      if (!updated) {
        throw new ApiError(404, "NOT_FOUND", "The route was not found.")
      }
      if (schedules) {
        await persistSchedules(tx, school.id, id, schedules)
      }
      if (
        driverId &&
        nextDriverMobile &&
        (body.enableDriverPortalAccount !== undefined ||
          body.driverInitialPassword ||
          body.resetDriverPortalPassword)
      ) {
        await provisionDriverPortalAccount(tx, school.id, driverId, nextDriverMobile, {
          enablePortalAccount: body.enableDriverPortalAccount ?? true,
          initialPassword: body.driverInitialPassword,
          resetPassword: body.resetDriverPortalPassword,
        })
      }
      return updated
    })

    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "transport.route.update",
      entityType: "transport_route",
      entityId: id,
      beforeData: { routeCode: current.routeCode, status: current.status },
      afterData: { routeCode: row.routeCode, status: row.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return { route: await toRouteDetail(school.id, row) }
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    const mapped = mapKnownRequestError(error)
    if (mapped) {
      throw mapped
    }
    throw error
  }
}

export async function archiveRoute(school: ResolvedSchool, adminId: string, id: string, meta: Meta) {
  const current = await getRouteRow(school.id, id)
  const db = getDb()
  const [row] = await db
    .update(transportRoutes)
    .set({ status: "archived", archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(transportRoutes.schoolId, school.id), eq(transportRoutes.id, id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The route was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "transport.route.archive",
    entityType: "transport_route",
    entityId: id,
    beforeData: { status: current.status },
    afterData: { status: "archived" },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { route: await toRouteDetail(school.id, row) }
}