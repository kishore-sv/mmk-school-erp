import type { RequestHandler } from "express"

import { ApiError } from "../platform/errors"
import { isFeatureEnabled } from "./entitlements.service"
import { featureKeyForRequest, type FeatureRouterScope } from "./api-route-features"

const FEATURE_MESSAGE =
  "This feature is not enabled for your school. Contact your MMK Platform Administrator for access."

export function enforceFeatureEntitlement(scope: FeatureRouterScope): RequestHandler {
  return async (req, _res, next) => {
    try {
      if (!req.school) {
        next()
        return
      }
      const path = req.path.startsWith("/") ? req.path : `/${req.path}`
      const featureKey = featureKeyForRequest(path, scope)
      if (!featureKey) {
        next()
        return
      }
      const enabled = await isFeatureEnabled(req.school.id, featureKey)
      if (!enabled) {
        next(new ApiError(403, "FEATURE_NOT_ENABLED", FEATURE_MESSAGE))
        return
      }
      next()
    } catch (error) {
      next(error)
    }
  }
}