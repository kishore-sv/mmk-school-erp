import { and, eq, isNull } from "drizzle-orm"

import { getDb, type DbExecutor } from "../../../db"
import { driverAccounts, transportDrivers, transportRoutes, transportTrips } from "../../../db/schema"
import { ApiError } from "../../platform/errors"
import { hashPassword } from "../../platform/auth/password"
import { mapKnownRequestError } from "../../../lib/map-request-error"

export function normalizeDriverMobile(mobile: string): string {
  return mobile.replace(/\D/g, "").slice(-10)
}

export function normalizeDriverLoginUsername(mobile: string): string {
  const digits = normalizeDriverMobile(mobile)
  if (digits.length !== 10) {
    throw new ApiError(400, "VALIDATION_ERROR", "Driver mobile must be a 10-digit number.")
  }
  return digits
}

export async function assertNoActiveTripForDriverOrVehicle(
  schoolId: string,
  driverId: string | null,
  vehicleId: string | null,
  excludeRouteId?: string,
) {
  const db = getDb()
  const activeStatuses = ["active", "paused"] as const
  if (vehicleId) {
    const [trip] = await db
      .select({ id: transportTrips.id })
      .from(transportTrips)
      .where(
        and(
          eq(transportTrips.schoolId, schoolId),
          eq(transportTrips.vehicleId, vehicleId),
          eq(transportTrips.status, "active"),
        ),
      )
      .limit(1)
    if (trip) {
      throw new ApiError(
        409,
        "ACTIVE_TRIP",
        "This vehicle has an active trip. Complete or resolve the trip before changing assignment.",
      )
    }
  }
  if (driverId) {
    const [trip] = await db
      .select({ id: transportTrips.id })
      .from(transportTrips)
      .where(
        and(
          eq(transportTrips.schoolId, schoolId),
          eq(transportTrips.driverId, driverId),
          eq(transportTrips.status, "active"),
        ),
      )
      .limit(1)
    if (trip) {
      throw new ApiError(
        409,
        "ACTIVE_TRIP",
        "This driver has an active trip. Complete or resolve the trip before changing assignment.",
      )
    }
  }
  if (excludeRouteId && driverId) {
    void excludeRouteId
  }
}

type UpsertDriverInput = {
  name: string | null | undefined
  mobile: string | null | undefined
  photoObjectKey: string | null
}

export async function upsertDriverForRoute(
  tx: DbExecutor,
  schoolId: string,
  input: UpsertDriverInput,
): Promise<string | null> {
  const mobile = input.mobile?.trim()
  if (!mobile) {
    return null
  }
  const loginUsername = normalizeDriverLoginUsername(mobile)
  const name = input.name?.trim() || "Driver"

  const [existing] = await tx
    .select()
    .from(transportDrivers)
    .where(and(eq(transportDrivers.schoolId, schoolId), eq(transportDrivers.mobile, loginUsername)))
    .limit(1)

  if (existing) {
    await tx
      .update(transportDrivers)
      .set({
        name,
        photoObjectKey: input.photoObjectKey ?? existing.photoObjectKey,
        updatedAt: new Date(),
      })
      .where(eq(transportDrivers.id, existing.id))
    return existing.id
  }

  const [inserted] = await tx
    .insert(transportDrivers)
    .values({
      schoolId,
      name,
      mobile: loginUsername,
      photoObjectKey: input.photoObjectKey,
      status: "active",
    })
    .returning()
  return inserted?.id ?? null
}

type PortalProvisionInput = {
  enablePortalAccount: boolean
  initialPassword?: string
  resetPassword?: boolean
}

export async function getDriverPortalSummary(schoolId: string, driverId: string | null) {
  if (!driverId) {
    return null
  }
  const db = getDb()
  const [account] = await db
    .select({
      id: driverAccounts.id,
      loginUsername: driverAccounts.loginUsername,
      status: driverAccounts.status,
      mustChangePassword: driverAccounts.mustChangePassword,
      lastLoginAt: driverAccounts.lastLoginAt,
    })
    .from(driverAccounts)
    .where(and(eq(driverAccounts.schoolId, schoolId), eq(driverAccounts.driverId, driverId)))
    .limit(1)
  if (!account) {
    return null
  }
  return {
    ...account,
    lastLoginAt: account.lastLoginAt?.toISOString() ?? null,
  }
}

export async function provisionDriverPortalAccount(
  tx: DbExecutor,
  schoolId: string,
  driverId: string,
  mobile: string,
  options: PortalProvisionInput,
) {
  const loginUsername = normalizeDriverLoginUsername(mobile)
  const [existing] = await tx
    .select()
    .from(driverAccounts)
    .where(and(eq(driverAccounts.schoolId, schoolId), eq(driverAccounts.driverId, driverId)))
    .limit(1)

  if (options.resetPassword && options.initialPassword) {
    if (!existing) {
      throw new ApiError(404, "NOT_FOUND", "Driver portal account was not found.")
    }
    const passwordHash = await hashPassword(options.initialPassword)
    await tx
      .update(driverAccounts)
      .set({
        passwordHash,
        mustChangePassword: true,
        status: "active",
        updatedAt: new Date(),
      })
      .where(eq(driverAccounts.id, existing.id))
    return
  }

  if (!options.enablePortalAccount) {
    if (existing) {
      await tx
        .update(driverAccounts)
        .set({ status: "disabled", updatedAt: new Date() })
        .where(eq(driverAccounts.id, existing.id))
    }
    return
  }

  if (existing && !options.initialPassword) {
    await tx
      .update(driverAccounts)
      .set({
        loginUsername,
        status: "active",
        updatedAt: new Date(),
      })
      .where(eq(driverAccounts.id, existing.id))
    return
  }

  if (!options.initialPassword || options.initialPassword.length < 8) {
    throw new ApiError(400, "VALIDATION_ERROR", "Initial password must be at least 8 characters.")
  }

  const passwordHash = await hashPassword(options.initialPassword)

  if (existing) {
    await tx
      .update(driverAccounts)
      .set({
        loginUsername,
        passwordHash,
        status: "active",
        updatedAt: new Date(),
      })
      .where(eq(driverAccounts.id, existing.id))
    return
  }

  const [usernameTaken] = await tx
    .select({ id: driverAccounts.id })
    .from(driverAccounts)
    .where(and(eq(driverAccounts.schoolId, schoolId), eq(driverAccounts.loginUsername, loginUsername)))
    .limit(1)
  if (usernameTaken) {
    throw new ApiError(409, "DUPLICATE_LOGIN", "Another driver portal account already uses this mobile number.")
  }

  try {
    await tx.insert(driverAccounts).values({
      schoolId,
      driverId,
      loginUsername,
      passwordHash,
      mustChangePassword: true,
      status: "active",
    })
  } catch (error) {
    const mapped = mapKnownRequestError(error)
    if (mapped) {
      throw mapped
    }
    throw error
  }
}

export async function revokeDriverSessions(db: DbExecutor, driverAccountId: string) {
  const { portalSessions } = await import("../../../db/schema")
  await db
    .update(portalSessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(portalSessions.driverAccountId, driverAccountId), isNull(portalSessions.revokedAt)))
}

export async function syncRouteDriverFields(
  tx: DbExecutor,
  schoolId: string,
  routeId: string,
  driverId: string | null,
  fallbackName: string | null,
  fallbackMobile: string | null,
  photoKey: string | null,
) {
  await tx
    .update(transportRoutes)
    .set({
      driverId,
      driverName: fallbackName,
      driverMobile: fallbackMobile,
      driverPhotoObjectKey: photoKey,
      updatedAt: new Date(),
    })
    .where(and(eq(transportRoutes.schoolId, schoolId), eq(transportRoutes.id, routeId)))
}