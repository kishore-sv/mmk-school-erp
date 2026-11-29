import type { Response } from "express"

import { accessTokenTtlSeconds, refreshCookieMaxAgeSeconds } from "../../../auth/session-policy"
import { env } from "../../../config"

export const PORTAL_ACCESS_COOKIE = "mmk_portal_access"
export const PORTAL_REFRESH_COOKIE = "mmk_portal_refresh"
export const PORTAL_CSRF_COOKIE = "mmk_portal_csrf"
export const PORTAL_RESET_COOKIE = "mmk_portal_reset"
const RESET_MAX_AGE = 10 * 60

function serialize(name: string, value: string, options: { maxAge: number; httpOnly: boolean }): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${options.maxAge}`,
  ]
  if (options.httpOnly) {
    parts.push("HttpOnly")
  }
  if (env.NODE_ENV === "production") {
    parts.push("Secure")
  }
  return parts.join("; ")
}

export function setPortalSessionCookies(
  res: Response,
  tokens: { accessToken: string; refreshToken: string; csrfToken: string },
  options?: { absoluteExpiresAt?: Date },
): void {
  const accessMax = accessTokenTtlSeconds()
  const refreshMax = options?.absoluteExpiresAt
    ? refreshCookieMaxAgeSeconds(options.absoluteExpiresAt)
    : 7 * 24 * 60 * 60
  res.append("Set-Cookie", serialize(PORTAL_ACCESS_COOKIE, tokens.accessToken, { maxAge: accessMax, httpOnly: true }))
  res.append("Set-Cookie", serialize(PORTAL_REFRESH_COOKIE, tokens.refreshToken, { maxAge: refreshMax, httpOnly: true }))
  res.append("Set-Cookie", serialize(PORTAL_CSRF_COOKIE, tokens.csrfToken, { maxAge: refreshMax, httpOnly: false }))
}

export function clearPortalSessionCookies(res: Response): void {
  for (const name of [PORTAL_ACCESS_COOKIE, PORTAL_REFRESH_COOKIE, PORTAL_CSRF_COOKIE]) {
    res.append("Set-Cookie", serialize(name, "", { maxAge: 0, httpOnly: name !== PORTAL_CSRF_COOKIE }))
  }
}

export function setPortalResetCookie(res: Response, token: string): void {
  res.append("Set-Cookie", serialize(PORTAL_RESET_COOKIE, token, { maxAge: RESET_MAX_AGE, httpOnly: true }))
}

export function clearPortalResetCookie(res: Response): void {
  res.append("Set-Cookie", serialize(PORTAL_RESET_COOKIE, "", { maxAge: 0, httpOnly: true }))
}

export function readPortalCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {}
  if (!header) {
    return cookies
  }
  for (const part of header.split(";")) {
    const separator = part.indexOf("=")
    if (separator === -1) {
      continue
    }
    const name = part.slice(0, separator).trim()
    const value = part.slice(separator + 1).trim()
    if (name) {
      cookies[name] = decodeURIComponent(value)
    }
  }
  return cookies
}