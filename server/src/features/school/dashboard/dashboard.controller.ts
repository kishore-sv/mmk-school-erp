import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import * as dashboard from "./dashboard.service"

export const getDashboardSummary: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ summary: await dashboard.getDashboardSummary(req.school) })
  } catch (error) {
    next(error)
  }
}