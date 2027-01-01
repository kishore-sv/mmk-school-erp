import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"

import { accessTokenTtlSeconds } from "../../../auth/session-policy"

export type PortalRole = "teacher" | "student" | "parent" | "driver"

export type PortalAccessClaims = {
  sub: string
  sid: string
  fam: string
  mcp: boolean
  sch: string
  ten: string
  rol: PortalRole
  eid: string
  sel?: string
  iat: number
  exp: number
}

function encode(value: string): string {
  return Buffer.from(value).toString("base64url")
}

export function signPortalAccessToken(
  claims: Omit<PortalAccessClaims, "iat" | "exp">,
  secret: string,
  now = Date.now(),
): string {
  const header = encode(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  const payload = encode(
    JSON.stringify({
      ...claims,
      iat: Math.floor(now / 1000),
      exp: Math.floor(now / 1000) + accessTokenTtlSeconds(),
    }),
  )
  const signature = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url")
  return `${header}.${payload}.${signature}`
}

export function verifyPortalAccessToken(token: string, secret: string, now = Date.now()): PortalAccessClaims | null {
  const parts = token.split(".")
  if (parts.length !== 3) {
    return null
  }
  const [header, payload, signature] = parts
  if (!header || !payload || !signature) {
    return null
  }
  const expected = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url")
  const actualBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
    return null
  }
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as PortalAccessClaims
    if (
      typeof claims.sub !== "string" ||
      typeof claims.sid !== "string" ||
      typeof claims.fam !== "string" ||
      typeof claims.mcp !== "boolean" ||
      typeof claims.sch !== "string" ||
      typeof claims.ten !== "string" ||
      typeof claims.rol !== "string" ||
      typeof claims.eid !== "string" ||
      typeof claims.exp !== "number"
    ) {
      return null
    }
    if (claims.exp * 1000 <= now) {
      return null
    }
    return claims
  } catch {
    return null
  }
}

export function createRefreshToken(): string {
  return randomBytes(32).toString("base64url")
}

export function createCsrfToken(): string {
  return randomBytes(16).toString("base64url")
}

export function hashPortalRefreshToken(token: string, secret: string): string {
  return createHmac("sha256", secret).update(`portal-refresh:${token}`).digest("hex")
}

export function createResetToken(): string {
  return randomBytes(32).toString("base64url")
}

export function hashPortalResetToken(token: string, secret: string): string {
  return createHmac("sha256", secret).update(`portal-reset:${token}`).digest("hex")
}

export function hashPortalTeacherOtp(otp: string, secret: string, schoolId: string, staffAccountId: string): string {
  return createHmac("sha256", secret).update(`portal-teacher-otp:${schoolId}:${staffAccountId}:${otp}`).digest("hex")
}

export function portalTeacherOtpMatches(
  otp: string,
  hash: string,
  secret: string,
  schoolId: string,
  staffAccountId: string,
): boolean {
  const actual = Buffer.from(hashPortalTeacherOtp(otp, secret, schoolId, staffAccountId))
  const expected = Buffer.from(hash)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}