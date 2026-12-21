import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { apiRouteRequirement } from "./api-route-permissions"
import { schoolAdminPersonalRouteAllowed } from "./school-admin-personal-routes"
import { assertApiAuthorized, loadEffectivePermissions } from "./authorization.service"

declare module "express-serve-static-core" {
  interface Request {
    schoolAdminPermissions?: Awaited<ReturnType<typeof loadEffectivePermissions>>
  }
}

export const loadSchoolAdminPermissions: RequestHandler = async (req, _res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      next()
      return
    }
    req.schoolAdminPermissions = await loadEffectivePermissions(req.school.id, req.schoolAdmin.id)
    next()
  } catch (error) {
    next(error)
  }
}

export const enforceSchoolApiAuthorization: RequestHandler = (req, _res, next) => {
  try {
  if (!req.schoolAdmin || !req.schoolAdminPermissions) {
      next()
      return
    }
    const path = req.path.startsWith("/") ? req.path : `/${req.path}`
    const method = req.method.toUpperCase()
    if (schoolAdminPersonalRouteAllowed(path, method)) {
      next()
      return
    }
    const requirement = apiRouteRequirement(path, method)
    assertApiAuthorized(req.schoolAdminPermissions, requirement)
    next()
  } catch (error) {
    next(error)
  }
}

export const requireSuperAdmin: RequestHandler = (req, _res, next) => {
  if (!req.schoolAdminPermissions?.isSuperAdmin) {
    next(new ApiError(403, "FORBIDDEN", "Only the super administrator can perform this action."))
    return
  }
  next()
}