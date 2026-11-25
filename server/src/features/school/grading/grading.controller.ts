import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import {
  gradingBandCreateSchema,
  gradingBandUpdateSchema,
  gradingSettingsUpdateSchema,
} from "./grading.schemas"
import * as grading from "./grading.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const getGrading: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json(await grading.getGrading(req.school))
  } catch (error) {
    next(error)
  }
}

export const updateGradingSettings: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = gradingSettingsUpdateSchema.parse(req.body)
    res.status(200).json({
      settings: await grading.updateGradingSettings(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const createBand: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = gradingBandCreateSchema.parse(req.body)
    res.status(201).json({
      band: await grading.createBand(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const updateBand: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The band id is required.")
    }
    const body = gradingBandUpdateSchema.parse(req.body)
    res.status(200).json({
      band: await grading.updateBand(req.school, req.schoolAdmin.id, id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const deleteBand: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The band id is required.")
    }
    await grading.deleteBand(req.school, req.schoolAdmin.id, id, meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}