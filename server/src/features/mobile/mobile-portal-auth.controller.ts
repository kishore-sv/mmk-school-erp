import type { NextFunction, Request, Response } from "express"

import { ApiError } from "../platform/errors"
import * as portalService from "../school/portal-auth/service"
import { loginSchema, selectChildSchema } from "../school/portal-auth/schemas"
import { accessTokenTtlSeconds } from "../../auth/session-policy"
import { attachSchoolByCode, publicSchoolByCode } from "./school-lookup"
import {
  mobileChangePasswordSchema,
  mobileLoginSchema,
  mobileLogoutSchema,
  mobileRefreshSchema,
  mobileResetPasswordSchema,
  mobileSelectChildSchema,
  mobileTeacherForgotSchema,
  mobileVerifyOtpSchema,
  schoolCodeSchema,
} from "./schemas"
import {
  createPortalPaymentHandoff,
  portalPaymentHandoffConsumeUrl,
  readPortalPaymentHandoff,
} from "./portal-payment-handoff"
import { resolveSchoolByCode } from "../../middleware/tenant-host"
import { getDb } from "../../db"
import { schools } from "../../db/schema"
import { eq } from "drizzle-orm"

function meta(req: Request) {
  return {
    ipAddress: req.ip || req.socket.remoteAddress || "0.0.0.0",
    userAgent: req.header("user-agent") ?? null,
    correlationId: req.requestId ?? null,
  }
}

function sessionPayload(issued: portalService.IssuedPortalSession) {
  return {
    accessToken: issued.accessToken,
    refreshToken: issued.refreshToken,
    accessTokenExpiresIn: accessTokenTtlSeconds(),
    absoluteExpiresAt: issued.absoluteExpiresAt.toISOString(),
  }
}

export async function lookupSchool(req: Request, res: Response, next: NextFunction) {
  try {
    const code = schoolCodeSchema.parse(req.params.schoolCode)
    const school = await publicSchoolByCode(code, meta(req).ipAddress)
    res.json({ school })
  } catch (error) {
    next(error)
  }
}

export async function mobileLogin(req: Request, res: Response) {
  const body = mobileLoginSchema.parse(req.body)
  const school = await attachSchoolByCode(body.schoolCode)
  req.school = school
  const credentials = loginSchema.parse(body)
  const issued = await portalService.login(school, credentials, meta(req))
  res.json({ user: issued.user, session: sessionPayload(issued) })
}

export async function mobileRefresh(req: Request, res: Response) {
  const body = mobileRefreshSchema.parse(req.body)
  const school = await attachSchoolByCode(body.schoolCode)
  req.school = school
  const issued = await portalService.refresh(school, body.refreshToken, meta(req))
  res.json({ user: issued.user, session: sessionPayload(issued) })
}

export async function mobileLogout(req: Request, res: Response) {
  const body = mobileLogoutSchema.parse(req.body)
  const school = await attachSchoolByCode(body.schoolCode)
  await portalService.logout(school, { refreshToken: body.refreshToken })
  res.status(204).end()
}

export async function mobileMe(req: Request, res: Response) {
  if (!req.portalUser) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  res.json({ user: req.portalUser })
}

export async function mobileSelectChild(req: Request, res: Response) {
  const body = mobileSelectChildSchema.parse(req.body)
  const school = await attachSchoolByCode(body.schoolCode)
  if (!req.portalUser || req.portalRole !== "parent" || !req.portalSessionId) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
  }
  const issued = await portalService.selectChild(
    school,
    req.portalUser.accountId,
    req.portalSessionId,
    selectChildSchema.parse(body).studentId,
    meta(req),
  )
  res.json({ user: issued.user, session: sessionPayload(issued) })
}

export async function mobileChangePassword(req: Request, res: Response) {
  if (!req.school || !req.portalUser || !req.portalSessionId) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  const body = mobileChangePasswordSchema.parse(req.body)
  const issued = await portalService.changePassword(
    req.school,
    req.portalUser.accountId,
    req.portalSessionId,
    body,
    meta(req),
  )
  res.json({ user: issued.user, session: sessionPayload(issued) })
}

export async function mobileForgotTeacherPassword(req: Request, res: Response) {
  const body = mobileTeacherForgotSchema.parse(req.body)
  const school = await attachSchoolByCode(body.schoolCode)
  await portalService.forgotTeacherPassword(school, body.email, meta(req))
  res.json({ message: portalService.neutralResetMessage() })
}

export async function mobileVerifyTeacherResetOtp(req: Request, res: Response) {
  const body = mobileVerifyOtpSchema.parse(req.body)
  const school = await attachSchoolByCode(body.schoolCode)
  const resetToken = await portalService.verifyTeacherResetOtp(school, body.email, body.otp)
  res.json({ resetToken })
}

export async function mobileResetTeacherPassword(req: Request, res: Response) {
  const body = mobileResetPasswordSchema.parse(req.body)
  const school = await attachSchoolByCode(body.schoolCode)
  const issued = await portalService.resetTeacherPassword(
    school,
    body.resetToken,
    body.newPassword,
    body.confirmPassword,
    meta(req),
  )
  res.json({ user: issued.user, session: sessionPayload(issued) })
}

export async function mobilePaymentHandoff(req: Request, res: Response) {
  if (!req.school || !req.portalUser || !req.portalSessionId) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this area.")
  }
  if (!["parent", "student"].includes(req.portalUser.role)) {
    throw new ApiError(403, "FORBIDDEN", "Online fee payments are only available to students and parents.")
  }
  if (req.portalUser.mustChangePassword) {
    throw new ApiError(403, "PASSWORD_CHANGE_REQUIRED", "Change the initial password before continuing.")
  }
  const handoff = await createPortalPaymentHandoff(req.school, req.portalSessionId)
  res.json({ url: handoff.url, expiresAt: handoff.expiresAt })
}

export async function mobilePaymentHandoffRedirect(req: Request, res: Response) {
  const rawToken = req.params.token
  const token = (Array.isArray(rawToken) ? rawToken[0] : rawToken)?.trim()
  if (!token) {
    res.status(400).json({ error: { code: "INVALID_HANDOFF", message: "The payment link is not valid." } })
    return
  }

  const payload = await readPortalPaymentHandoff(token)
  if (!payload) {
    res.status(400).json({ error: { code: "INVALID_HANDOFF", message: "This payment link expired. Open Pay fees again." } })
    return
  }

  const [school] = await getDb()
    .select()
    .from(schools)
    .where(eq(schools.id, payload.schoolId))
    .limit(1)
  if (!school) {
    res.status(400).json({ error: { code: "INVALID_HANDOFF", message: "The payment link is not valid." } })
    return
  }

  const resolved = await resolveSchoolByCode(school.schoolCode)
  if (!resolved) {
    res.status(400).json({ error: { code: "INVALID_HANDOFF", message: "The payment link is not valid." } })
    return
  }

  res.redirect(302, portalPaymentHandoffConsumeUrl(resolved, token))
}