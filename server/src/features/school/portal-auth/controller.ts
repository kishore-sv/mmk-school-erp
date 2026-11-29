import type { Request, Response } from "express"

import {
  setPortalResetCookie,
  setPortalSessionCookies,
  clearPortalSessionCookies,
  readPortalCookies,
  PORTAL_RESET_COOKIE,
  PORTAL_REFRESH_COOKIE,
} from "./cookies"
import * as service from "./service"
import {
  changePasswordSchema,
  loginSchema,
  resetPasswordSchema,
  selectChildSchema,
  teacherForgotSchema,
  verifyOtpSchema,
} from "./schemas"

function meta(req: Request) {
  return {
    ipAddress: req.ip || req.socket.remoteAddress || "0.0.0.0",
    userAgent: req.header("user-agent") ?? null,
    correlationId: req.requestId ?? null,
  }
}

export async function login(req: Request, res: Response) {
  const body = loginSchema.parse(req.body)
  const issued = await service.login(req.school!, body, meta(req))
  setPortalSessionCookies(res, issued, { absoluteExpiresAt: issued.absoluteExpiresAt })
  res.json({ user: issued.user })
}

export async function refresh(req: Request, res: Response) {
  const refreshToken = readPortalCookies(req.header("cookie"))[PORTAL_REFRESH_COOKIE]
  if (!refreshToken) {
    res.status(401).json({ error: { code: "INVALID_SESSION", message: "The session is no longer valid." } })
    return
  }
  const issued = await service.refresh(req.school!, refreshToken, meta(req))
  setPortalSessionCookies(res, issued, { absoluteExpiresAt: issued.absoluteExpiresAt })
  res.json({ user: issued.user })
}

export async function logout(req: Request, res: Response) {
  const refreshToken = readPortalCookies(req.header("cookie"))[PORTAL_REFRESH_COOKIE]
  await service.logout(req.school!, { refreshToken, sessionId: req.portalSessionId })
  clearPortalSessionCookies(res)
  res.status(204).end()
}

export async function me(req: Request, res: Response) {
  res.json({ user: req.portalUser })
}

export async function changePassword(req: Request, res: Response) {
  const body = changePasswordSchema.parse(req.body)
  const issued = await service.changePassword(req.school!, req.portalUser!.accountId, req.portalSessionId!, body, meta(req))
  setPortalSessionCookies(res, issued, { absoluteExpiresAt: issued.absoluteExpiresAt })
  res.json({ user: issued.user })
}

export async function selectChild(req: Request, res: Response) {
  const body = selectChildSchema.parse(req.body)
  const issued = await service.selectChild(
    req.school!,
    req.portalUser!.accountId,
    req.portalSessionId!,
    body.studentId,
    meta(req),
  )
  setPortalSessionCookies(res, issued, { absoluteExpiresAt: issued.absoluteExpiresAt })
  res.json({ user: issued.user })
}

export async function forgotTeacherPassword(req: Request, res: Response) {
  const body = teacherForgotSchema.parse(req.body)
  await service.forgotTeacherPassword(req.school!, body.email, meta(req))
  res.json({ message: service.neutralResetMessage() })
}

export async function verifyTeacherResetOtp(req: Request, res: Response) {
  const body = verifyOtpSchema.parse(req.body)
  const token = await service.verifyTeacherResetOtp(req.school!, body.email, body.otp)
  setPortalResetCookie(res, token)
  res.status(204).end()
}

export async function resetTeacherPassword(req: Request, res: Response) {
  const body = resetPasswordSchema.parse(req.body)
  const resetToken = readPortalCookies(req.header("cookie"))[PORTAL_RESET_COOKIE]
  if (!resetToken) {
    res.status(400).json({ error: { code: "INVALID_RESET", message: "The password reset session is no longer valid." } })
    return
  }
  const issued = await service.resetTeacherPassword(req.school!, resetToken, body.newPassword, body.confirmPassword, meta(req))
  setPortalSessionCookies(res, issued, { absoluteExpiresAt: issued.absoluteExpiresAt })
  res.json({ user: issued.user })
}