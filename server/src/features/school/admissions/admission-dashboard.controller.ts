import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import {
  admissionDashboardActivityQuerySchema,
  admissionDashboardQuerySchema,
} from "./admission-dashboard.schemas"
import * as dashboard from "./admission-dashboard.service"

function requireAdmin(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  if (!req.schoolAdminPermissions) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this resource.")
  }
  return {
    school: req.school,
    permissions: req.schoolAdminPermissions,
  }
}

export const getDashboard: RequestHandler = async (req, res, next) => {
  try {
    const { school, permissions } = requireAdmin(req)
    const query = admissionDashboardQuerySchema.parse(req.query)
    res.status(200).json(await dashboard.getAdmissionDashboard(school, permissions, query))
  } catch (error) {
    next(error)
  }
}

export const listActivity: RequestHandler = async (req, res, next) => {
  try {
    const { school, permissions } = requireAdmin(req)
    const query = admissionDashboardActivityQuerySchema.parse(req.query)
    res.status(200).json(await dashboard.listAdmissionDashboardActivity(school, permissions, query))
  } catch (error) {
    next(error)
  }
}