import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { hostFromRequest } from "../../../middleware/tenant-host"
import { portalPublicSettingsUpdateSchema } from "./portal-public.schemas"
import * as portalPublic from "./portal-public.service"

function schoolOf(req: Parameters<RequestHandler>[0]) {
  if (!req.school) {
    throw new ApiError(404, "NOT_FOUND", "Not found.")
  }
  return req.school
}

export const publicSite: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const payload = await portalPublic.getPublicPortalSite(school, hostFromRequest(req))
    res.status(200).json(payload)
  } catch (error) {
    next(error)
  }
}

export const adminSettings: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    res.status(200).json({ settings: await portalPublic.getPortalPublicSettingsForAdmin(school) })
  } catch (error) {
    next(error)
  }
}

export const updateAdminSettings: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    if (!req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = portalPublicSettingsUpdateSchema.parse(req.body)
    const actorId = req.schoolAdmin.id
    const settings = await portalPublic.updatePortalPublicSettings(school, actorId, body)
    res.status(200).json({ settings })
  } catch (error) {
    next(error)
  }
}