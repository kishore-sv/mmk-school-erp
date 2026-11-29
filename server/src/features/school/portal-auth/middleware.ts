import type { RequestHandler } from "express"

import { env } from "../../../config"
import { ApiError } from "../../platform/errors"
import { isAllowedBrowserOrigin } from "../../../tenant/origins"
import { PORTAL_ACCESS_COOKIE, PORTAL_CSRF_COOKIE, readPortalCookies } from "./cookies"
import * as service from "./service"
import { verifyPortalAccessToken, type PortalRole } from "./token"

const UNSAFE = new Set(["POST", "PATCH", "PUT", "DELETE"])

export const requirePortalOrigin: RequestHandler = (req, _res, next) => {
  if (!UNSAFE.has(req.method)) {
    next()
    return
  }
  const origin = req.header("origin")
  if (!origin || !isAllowedBrowserOrigin(origin, env)) {
    next(new ApiError(403, "ORIGIN_REJECTED", "The request origin is not allowed."))
    return
  }
  next()
}

export const requirePortalCsrf: RequestHandler = (req, _res, next) => {
  if (!UNSAFE.has(req.method)) {
    next()
    return
  }
  const cookies = readPortalCookies(req.header("cookie"))
  const header = req.header("x-csrf-token")
  const cookie = cookies[PORTAL_CSRF_COOKIE]
  if (!header || !cookie || header !== cookie) {
    next(new ApiError(403, "CSRF_REJECTED", "The request could not be verified."))
    return
  }
  next()
}

export function requirePortalUser(expectedRole?: PortalRole): RequestHandler {
  return async (req, _res, next) => {
    try {
      if (!req.school) {
        throw new ApiError(404, "NOT_FOUND", "Not found.")
      }
      const cookies = readPortalCookies(req.header("cookie"))
      const bearer = req.header("authorization")
      const bearerToken = bearer?.startsWith("Bearer ") ? bearer.slice("Bearer ".length).trim() : null
      const token = bearerToken || cookies[PORTAL_ACCESS_COOKIE]
      if (!token) {
        throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
      }
      const claims = verifyPortalAccessToken(token, env.SCHOOL_ACCESS_TOKEN_SECRET)
      if (!claims || claims.sch !== req.school.id || claims.ten !== req.school.tenantId) {
        throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
      }
      if (expectedRole && claims.rol !== expectedRole) {
        throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
      }
      const { session, account } = await service.requireActivePortalSession(req.school, claims.sid, claims.sub)
      req.portalUser = await service.currentUser(req.school, claims.sid, claims.sub)
      req.portalSessionId = claims.sid
      req.portalRole = claims.rol
      req.portalClaims = claims
      req.portalAccount = account
      req.portalSession = session
      next()
    } catch (error) {
      next(error)
    }
  }
}

export const requirePortalPasswordChanged: RequestHandler = (req, _res, next) => {
  if (req.portalUser?.mustChangePassword) {
    next(new ApiError(403, "PASSWORD_CHANGE_REQUIRED", "Change the initial password before continuing."))
    return
  }
  next()
}