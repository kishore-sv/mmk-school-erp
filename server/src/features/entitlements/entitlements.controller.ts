import type { RequestHandler } from "express"

import { ApiError } from "../platform/errors"
import {
  getPlatformCatalogue,
  getPlatformSchoolFeatures,
  getSchoolFeaturesPayload,
  updateSchoolFeatures,
} from "./entitlements.service"
import { updateSchoolFeaturesSchema } from "./entitlements.schemas"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? req.socket.remoteAddress ?? "unknown",
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const schoolFeatures: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const payload = await getSchoolFeaturesPayload(req.school.id)
    res.status(200).json({
      schoolId: req.school.id,
      schoolCode: req.school.schoolCode,
      ...payload,
    })
  } catch (error) {
    next(error)
  }
}

export const platformCatalogue: RequestHandler = async (_req, res, next) => {
  try {
    const catalogue = await getPlatformCatalogue()
    res.status(200).json({ features: catalogue })
  } catch (error) {
    next(error)
  }
}

export const platformSchoolFeatures: RequestHandler = async (req, res, next) => {
  try {
    const schoolId = typeof req.params.id === "string" ? req.params.id : req.params.id?.[0]
    if (!schoolId) {
      throw new ApiError(400, "VALIDATION_ERROR", "School id is required.")
    }
    const payload = await getPlatformSchoolFeatures(schoolId)
    res.status(200).json(payload)
  } catch (error) {
    next(error)
  }
}

export const platformUpdateSchoolFeatures: RequestHandler = async (req, res, next) => {
  try {
    const schoolId = typeof req.params.id === "string" ? req.params.id : req.params.id?.[0]
    if (!schoolId) {
      throw new ApiError(400, "VALIDATION_ERROR", "School id is required.")
    }
    const body = updateSchoolFeaturesSchema.parse(req.body)
    if (!req.platformAdmin) {
      throw new ApiError(401, "UNAUTHORIZED", "Authentication required.")
    }
    try {
      const payload = await updateSchoolFeatures({
        schoolId,
        actorId: req.platformAdmin.id,
        featureKeys: body.featureKeys,
        reason: body.reason,
        meta: meta(req),
      })
      res.status(200).json(payload)
    } catch (error) {
      if (error instanceof Error && error.message) {
        throw new ApiError(400, "VALIDATION_ERROR", error.message)
      }
      throw error
    }
  } catch (error) {
    next(error)
  }
}