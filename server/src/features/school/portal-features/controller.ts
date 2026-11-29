import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import * as service from "./service"
import type { PortalFeaturesUser } from "./service"
import { portalCalendarMonthSchema, portalTimetableWeekSchema } from "./schemas"

function sessionSlice(req: Parameters<RequestHandler>[0]) {
  return { selectedStudentId: req.portalSession?.selectedStudentId ?? null }
}

function portalActor(req: Parameters<RequestHandler>[0]): PortalFeaturesUser {
  const user = req.portalUser!
  return {
    role: user.role,
    entityId: user.entityId,
    loginUsername: user.loginUsername,
    displayName: user.displayName,
    subtitle: user.subtitle,
    selectedStudent: user.selectedStudent,
    linkedChildren: user.linkedChildren,
  }
}

export const dashboard: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json({ dashboard: await service.portalDashboard(req.school, portalActor(req), sessionSlice(req)) })
  } catch (error) {
    next(error)
  }
}

export const calendarMonth: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const query = portalCalendarMonthSchema.parse(req.query)
    res.status(200).json(await service.portalCalendarMonth(req.school, query.year, query.month))
  } catch (error) {
    next(error)
  }
}

export const timetableWeek: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const query = portalTimetableWeekSchema.parse(req.query)
    res.status(200).json(await service.portalTimetableWeek(req.school, portalActor(req), sessionSlice(req), query.from))
  } catch (error) {
    next(error)
  }
}

export const profile: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.portalUser) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json({ profile: await service.portalProfile(req.school, portalActor(req), sessionSlice(req)) })
  } catch (error) {
    next(error)
  }
}