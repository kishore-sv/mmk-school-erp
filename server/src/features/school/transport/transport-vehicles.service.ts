import { and, asc, count, eq, ilike, inArray, notInArray, or, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { transportRoutes, transportVehicles } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { mapKnownRequestError } from "../../../lib/map-request-error"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { normalizeRegistrationNumber } from "./transport-normalize"
import type { VehicleCreate, VehicleListQuery, VehicleUpdate } from "./transport.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

function toPublic(
  row: typeof transportVehicles.$inferSelect,
  assignedRoute: { id: string; routeName: string; routeCode: string; status: string } | null,
) {
  return {
    id: row.id,
    registrationNumber: row.registrationNumber,
    vehicleName: row.vehicleName,
    vehicleType: row.vehicleType,
    seatingCapacity: row.seatingCapacity,
    description: row.description ?? null,
    status: row.status,
    assignedRoute,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function getVehicleRow(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(transportVehicles)
    .where(and(eq(transportVehicles.schoolId, schoolId), eq(transportVehicles.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The vehicle was not found.")
  }
  return row
}

async function assignedRoutesMap(schoolId: string, vehicleIds: string[]) {
  if (vehicleIds.length === 0) {
    return new Map<string, { id: string; routeName: string; routeCode: string; status: string }>()
  }
  const rows = await getDb()
    .select({
      vehicleId: transportRoutes.vehicleId,
      id: transportRoutes.id,
      routeName: transportRoutes.routeName,
      routeCode: transportRoutes.routeCode,
      status: transportRoutes.status,
    })
    .from(transportRoutes)
    .where(
      and(
        eq(transportRoutes.schoolId, schoolId),
        inArray(transportRoutes.vehicleId, vehicleIds),
        inArray(transportRoutes.status, ["active", "inactive"]),
      ),
    )
  const map = new Map<string, { id: string; routeName: string; routeCode: string; status: string }>()
  for (const row of rows) {
    if (row.vehicleId) {
      map.set(row.vehicleId, {
        id: row.id,
        routeName: row.routeName,
        routeCode: row.routeCode,
        status: row.status,
      })
    }
  }
  return map
}

export async function listVehicles(school: ResolvedSchool, query: VehicleListQuery) {
  const db = getDb()
  const offset = (query.page - 1) * query.pageSize
  const conditions = [eq(transportVehicles.schoolId, school.id)]
  if (query.status) {
    conditions.push(eq(transportVehicles.status, query.status))
  } else {
    conditions.push(inArray(transportVehicles.status, ["active", "inactive"]))
  }
  if (query.vehicleType) {
    conditions.push(eq(transportVehicles.vehicleType, query.vehicleType))
  }
  if (query.q) {
    const pattern = `%${query.q.replace(/%/g, "\\%")}%`
    conditions.push(
      or(
        ilike(transportVehicles.registrationNumber, pattern),
        ilike(transportVehicles.vehicleName, pattern),
      )!,
    )
  }

  let vehicleIdsFilter: string[] | null = null
  if (query.assignment === "assigned" || query.assignment === "unassigned") {
    const assigned = await db
      .select({ vehicleId: transportRoutes.vehicleId })
      .from(transportRoutes)
      .where(
        and(
          eq(transportRoutes.schoolId, school.id),
          sql`${transportRoutes.vehicleId} is not null`,
          inArray(transportRoutes.status, ["active", "inactive"]),
        ),
      )
    const ids = [...new Set(assigned.map((r) => r.vehicleId).filter((id): id is string => !!id))]
    if (query.assignment === "assigned") {
      if (ids.length === 0) {
        return { vehicles: [], pagination: { page: query.page, pageSize: query.pageSize, total: 0, totalPages: 0 } }
      }
      vehicleIdsFilter = ids
    } else {
      vehicleIdsFilter = ids
    }
  }

  if (vehicleIdsFilter !== null) {
    if (query.assignment === "assigned") {
      conditions.push(inArray(transportVehicles.id, vehicleIdsFilter))
    } else if (vehicleIdsFilter.length > 0) {
      conditions.push(notInArray(transportVehicles.id, vehicleIdsFilter))
    }
  }

  const where = and(...conditions)
  const [totalRow] = await db.select({ total: count() }).from(transportVehicles).where(where)
  const total = Number(totalRow?.total ?? 0)
  const rows = await db
    .select()
    .from(transportVehicles)
    .where(where)
    .orderBy(asc(transportVehicles.registrationNumber))
    .limit(query.pageSize)
    .offset(offset)

  const assignmentMap = await assignedRoutesMap(
    school.id,
    rows.map((r) => r.id),
  )

  return {
    vehicles: rows.map((row) => toPublic(row, assignmentMap.get(row.id) ?? null)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.pageSize),
    },
  }
}

export async function getVehicle(school: ResolvedSchool, id: string) {
  const row = await getVehicleRow(school.id, id)
  const assignmentMap = await assignedRoutesMap(school.id, [row.id])
  return { vehicle: toPublic(row, assignmentMap.get(row.id) ?? null) }
}

export async function createVehicle(
  school: ResolvedSchool,
  adminId: string,
  body: VehicleCreate,
  meta: Meta,
) {
  const registrationNumber = normalizeRegistrationNumber(body.registrationNumber)
  const db = getDb()
  try {
    const [row] = await db
      .insert(transportVehicles)
      .values({
        schoolId: school.id,
        registrationNumber,
        vehicleName: body.vehicleName?.trim() || null,
        vehicleType: body.vehicleType,
        seatingCapacity: body.seatingCapacity,
        description: body.description?.trim() || null,
        status: body.status,
      })
      .returning()
    if (!row) {
      throw new ApiError(500, "INTERNAL_ERROR", "The vehicle could not be created.")
    }
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "transport.vehicle.create",
      entityType: "transport_vehicle",
      entityId: row.id,
      afterData: { registrationNumber },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return { vehicle: toPublic(row, null) }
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

export async function updateVehicle(
  school: ResolvedSchool,
  adminId: string,
  id: string,
  body: VehicleUpdate,
  meta: Meta,
) {
  const existing = await getVehicleRow(school.id, id)
  if (body.status === "inactive" && existing.status === "active") {
    const assignmentMap = await assignedRoutesMap(school.id, [id])
    const route = assignmentMap.get(id)
    if (route && route.status === "active") {
      throw new ApiError(
        409,
        "VEHICLE_ASSIGNED",
        `This vehicle is assigned to active route ${route.routeName} (${route.routeCode}). Reassign or deactivate the route before marking the vehicle inactive.`,
      )
    }
  }
  const db = getDb()
  const patch: Partial<typeof transportVehicles.$inferInsert> = {
    updatedAt: new Date(),
  }
  if (body.registrationNumber !== undefined) {
    patch.registrationNumber = normalizeRegistrationNumber(body.registrationNumber)
  }
  if (body.vehicleName !== undefined) {
    patch.vehicleName = body.vehicleName.trim() || null
  }
  if (body.vehicleType !== undefined) {
    patch.vehicleType = body.vehicleType
  }
  if (body.seatingCapacity !== undefined) {
    patch.seatingCapacity = body.seatingCapacity
  }
  if (body.description !== undefined) {
    patch.description = body.description?.trim() || null
  }
  if (body.status !== undefined) {
    patch.status = body.status
  }
  try {
    const [row] = await db
      .update(transportVehicles)
      .set(patch)
      .where(and(eq(transportVehicles.schoolId, school.id), eq(transportVehicles.id, id)))
      .returning()
    if (!row) {
      throw new ApiError(404, "NOT_FOUND", "The vehicle was not found.")
    }
    await insertSchoolAudit(db, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "transport.vehicle.update",
      entityType: "transport_vehicle",
      entityId: id,
      afterData: { registrationNumber: row.registrationNumber, status: row.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    const assignmentMap = await assignedRoutesMap(school.id, [id])
    return { vehicle: toPublic(row, assignmentMap.get(id) ?? null) }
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

export async function archiveVehicle(school: ResolvedSchool, adminId: string, id: string, meta: Meta) {
  const existing = await getVehicleRow(school.id, id)
  const assignmentMap = await assignedRoutesMap(school.id, [id])
  const route = assignmentMap.get(id)
  if (route && route.status === "active") {
    throw new ApiError(
      409,
      "VEHICLE_ASSIGNED",
      `This vehicle is assigned to active route ${route.routeName} (${route.routeCode}). Update that route before archiving the vehicle.`,
    )
  }
  const db = getDb()
  const [row] = await db
    .update(transportVehicles)
    .set({ status: "archived", archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(transportVehicles.schoolId, school.id), eq(transportVehicles.id, id)))
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The vehicle was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "transport.vehicle.archive",
    entityType: "transport_vehicle",
    entityId: id,
    beforeData: { status: existing.status },
    afterData: { status: "archived" },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { vehicle: toPublic(row, assignmentMap.get(id) ?? null) }
}

export async function assertActiveVehicleAssignable(schoolId: string, vehicleId: string) {
  const row = await getVehicleRow(schoolId, vehicleId)
  if (row.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Only active vehicles can be assigned to a route.")
  }
  return row
}