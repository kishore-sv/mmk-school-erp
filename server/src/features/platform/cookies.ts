import type { Response } from "express"

import { accessTokenTtlSeconds, refreshCookieMaxAgeSeconds } from "../../auth/session-policy"
import { env } from "../../config"

export const ACCESS_COOKIE = "mmk_platform_access"
export const REFRESH_COOKIE = "mmk_platform_refresh"
export const CSRF_COOKIE = "mmk_platform_csrf"
export const RESET_COOKIE = "mmk_platform_reset"
const RESET_MAX_AGE = 10 * 60

function serialize(
  name: string,
  value: string,
  options: { maxAge: number; httpOnly: boolean },
): string {
  const parts = [
    `${name}=${value}`,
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

export function setSessionCookies(
  res: Response,
  tokens: { accessToken: string; refreshToken: string; csrfToken: string },
  options?: { absoluteExpiresAt?: Date },
): void {
  const accessMax = accessTokenTtlSeconds()
  const refreshMax = options?.absoluteExpiresAt
    ? refreshCookieMaxAgeSeconds(options.absoluteExpiresAt)
    : 7 * 24 * 60 * 60
  res.append(
    "Set-Cookie",
    serialize(ACCESS_COOKIE, tokens.accessToken, {
      maxAge: accessMax,
      httpOnly: true,
    }),
  )
  res.append(
    "Set-Cookie",
    serialize(REFRESH_COOKIE, tokens.refreshToken, {
      maxAge: refreshMax,
      httpOnly: true,
    }),
  )
  res.append(
    "Set-Cookie",
    serialize(CSRF_COOKIE, tokens.csrfToken, {
      maxAge: refreshMax,
      httpOnly: false,
    }),
  )
}

export function setResetCookie(res: Response, token: string): void {
  res.append(
    "Set-Cookie",
    serialize(RESET_COOKIE, token, { maxAge: RESET_MAX_AGE, httpOnly: true }),
  )
}

export function clearResetCookie(res: Response): void {
  res.append("Set-Cookie", serialize(RESET_COOKIE, "", { maxAge: 0, httpOnly: true }))
}

export function clearSessionCookies(res: Response): void {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, CSRF_COOKIE]) {
    res.append(
      "Set-Cookie",
      serialize(name, "", { maxAge: 0, httpOnly: name !== CSRF_COOKIE }),
    )
  }
}

export function readCookies(header: string | undefined): Record<string, string> {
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
