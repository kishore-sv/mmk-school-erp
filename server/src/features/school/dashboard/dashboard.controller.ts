import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import * as dashboard from "./dashboard.service"

export const getDashboardSummary: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    if (!req.schoolAdminPermissions) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this resource.")
    }
    res.status(200).json({
      summary: await dashboard.getDashboardSummary(req.school, req.schoolAdminPermissions),
    })
  } catch (error) {
    next(error)
  }
}