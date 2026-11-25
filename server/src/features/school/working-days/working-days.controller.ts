import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { workingDaysUpdateSchema } from "./working-days.schemas"
import * as days from "./working-days.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const getWorkingDays: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ days: await days.listWorkingDays(req.school) })
  } catch (error) {
    next(error)
  }
}

export const updateWorkingDays: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = workingDaysUpdateSchema.parse(req.body)
    res.status(200).json({
      days: await days.updateWorkingDays(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}