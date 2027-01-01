import type { RequestHandler } from "express"
import { z } from "zod"

import { ApiError } from "../platform/errors"
import * as portalAuth from "../school/portal-auth/service"
import {
  driverLocationsSchema,
  driverTripPrepareSchema,
} from "../school/transport/transport.schemas"
import * as driverTransport from "../school/transport/driver-transport.service"
import * as trips from "../school/transport/transport-trips.service"
import { isFeatureEnabled } from "../entitlements/entitlements.service"

const driverLoginSchema = z.object({
  mobile: z.string().trim().min(8).max(15),
  password: z.string().min(1).max(128),
})

const driverTripListQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).optional(),
})

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? "0.0.0.0",
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId ?? null,
  }
}

async function assertTrackingEnabled(schoolId: string) {
  const enabled = await isFeatureEnabled(schoolId, "transport_vehicle_tracking")
  if (!enabled) {
    throw new ApiError(403, "FEATURE_DISABLED", "Bus tracking is not enabled for this school.")
  }
}

export const driverLogin: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    await assertTrackingEnabled(req.school.id)
    const body = driverLoginSchema.parse(req.body)
    const issued = await portalAuth.login(
      req.school,
      { username: body.mobile, password: body.password, role: "driver" },
      meta(req),
    )
  res.status(200).json({
    user: issued.user,
    session: {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      absoluteExpiresAt: issued.absoluteExpiresAt.toISOString(),
    },
  })
  } catch (error) {
    next(error)
  }
}

export const driverRefresh: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const refreshToken = z.object({ refreshToken: z.string().min(1) }).parse(req.body).refreshToken
    const issued = await portalAuth.refresh(req.school, refreshToken, meta(req))
    if (issued.user.role !== "driver") {
      throw new ApiError(401, "INVALID_SESSION", "The session is no longer valid.")
    }
    res.status(200).json({
      user: issued.user,
      session: {
        accessToken: issued.accessToken,
        refreshToken: issued.refreshToken,
        absoluteExpiresAt: issued.absoluteExpiresAt.toISOString(),
      },
    })
  } catch (error) {
    next(error)
  }
}

export const driverLogout: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalSessionId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    await portalAuth.logout(req.school, { sessionId: req.portalSessionId })
    res.status(200).json({ ok: true })
  } catch (error) {
    next(error)
  }
}

export const driverMe: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json({ user: req.portalUser })
  } catch (error) {
    next(error)
  }
}

export const driverAssignment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    await assertTrackingEnabled(req.school.id)
    const payload = await trips.driverAssignmentPayload(req.school, req.portalUser.entityId)
    const extras = await driverTransport.driverAssignmentExtras(req.school, req.portalUser.entityId)
    const active = await trips.getActiveDriverTrip(req.school, req.portalUser.entityId)
    const completedTripsToday = await trips.getDriverCompletedTripsToday(
      req.school,
      req.portalUser.entityId,
    )
    res.status(200).json({
      ...payload,
      school: extras.school,
      driver: extras.driver,
      activeTrip: active.trip,
      completedTripsToday,
    })
  } catch (error) {
    next(error)
  }
}

export const driverPrepareTrip: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    const body = driverTripPrepareSchema.parse(req.body)
    const result = await trips.prepareTrip(req.school, req.portalUser.entityId, body.scheduleType)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export const driverStartTrip: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    const tripId = [req.params.tripId].flat()[0]!
    const result = await trips.startTrip(req.school, req.portalUser.entityId, tripId)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export const driverPauseTrip: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    const tripId = [req.params.tripId].flat()[0]!
    res.status(200).json(await trips.pauseTrip(req.school, req.portalUser.entityId, tripId))
  } catch (error) {
    next(error)
  }
}

export const driverResumeTrip: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    const tripId = [req.params.tripId].flat()[0]!
    res.status(200).json(await trips.resumeTrip(req.school, req.portalUser.entityId, tripId))
  } catch (error) {
    next(error)
  }
}

export const driverEndTrip: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    const tripId = [req.params.tripId].flat()[0]!
    res.status(200).json(await trips.endTrip(req.school, req.portalUser.entityId, tripId))
  } catch (error) {
    next(error)
  }
}

export const driverActiveTrip: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    res.status(200).json(await trips.getActiveDriverTrip(req.school, req.portalUser.entityId))
  } catch (error) {
    next(error)
  }
}

export const driverStudents: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    await assertTrackingEnabled(req.school.id)
    const scheduleType = z
      .enum(["morning_pickup", "afternoon_drop"])
      .parse(req.query.scheduleType ?? "morning_pickup")
    res.status(200).json(
      await driverTransport.driverAssignedStudents(req.school, req.portalUser.entityId, scheduleType),
    )
  } catch (error) {
    next(error)
  }
}

export const driverListTrips: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    await assertTrackingEnabled(req.school.id)
    const query = driverTripListQuerySchema.parse(req.query)
    res.status(200).json(await trips.listDriverTripHistory(req.school, req.portalUser.entityId, query))
  } catch (error) {
    next(error)
  }
}

export const driverTripTracking: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    await assertTrackingEnabled(req.school.id)
    const tripId = [req.params.tripId].flat()[0]!
    res.status(200).json(
      await driverTransport.driverTripTracking(req.school, req.portalUser.entityId, tripId),
    )
  } catch (error) {
    next(error)
  }
}

export const driverPostLocations: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || req.portalRole !== "driver") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
    }
    const tripId = [req.params.tripId].flat()[0]!
    const body = driverLocationsSchema.parse(req.body)
    res.status(200).json(await trips.ingestTripLocations(req.school, req.portalUser.entityId, tripId, body.locations))
  } catch (error) {
    next(error)
  }
}

export const driverChangePassword: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser || !req.portalSessionId || req.portalRole !== "driver") {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = z
      .object({
        currentPassword: z.string().optional(),
        newPassword: z.string().min(8),
        confirmPassword: z.string().optional(),
      })
      .parse(req.body)
    const issued = await portalAuth.changePassword(
      req.school,
      req.portalUser.accountId,
      req.portalSessionId,
      body,
      meta(req),
    )
    res.status(200).json({
      user: issued.user,
      session: {
        accessToken: issued.accessToken,
        refreshToken: issued.refreshToken,
        absoluteExpiresAt: issued.absoluteExpiresAt.toISOString(),
      },
    })
  } catch (error) {
    next(error)
  }
}