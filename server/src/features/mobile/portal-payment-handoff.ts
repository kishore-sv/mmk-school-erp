import { randomBytes } from "node:crypto"

import { env } from "../../config"
import type { ResolvedSchool } from "../../middleware/tenant-host"
import { RedisClient } from "bun"

const HANDOFF_TTL_SECONDS = 120
const HANDOFF_PREFIX = "mobile_portal_handoff:"

let redis: RedisClient | null = null

function getRedis(): RedisClient {
  redis ??= new RedisClient(env.REDIS_URL)
  return redis
}

function handoffKey(token: string): string {
  return `${HANDOFF_PREFIX}${token}`
}

/** Read at call time so handoff URLs update after .env edits once the dev server restarts. */
export function resolveSchoolPortalHandoffPublicBaseDomain(): string | undefined {
  const raw =
    process.env.SCHOOL_PORTAL_PUBLIC_BASE_DOMAIN?.trim() ||
    env.SCHOOL_PORTAL_PUBLIC_BASE_DOMAIN?.trim()
  if (!raw) {
    return undefined
  }
  return raw.replace(/^\./, "")
}

function portalHandoffOrigin(schoolCode: string): string {
  const code = schoolCode.toLowerCase()
  const publicBase = resolveSchoolPortalHandoffPublicBaseDomain()
  if (publicBase) {
    return `https://${code}.${publicBase}`
  }
  if (env.NODE_ENV === "production") {
    return `https://${code}.${env.SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN}`
  }
  return `http://${code}.${env.SCHOOL_PORTAL_LOCAL_BASE_DOMAIN}:${env.SCHOOL_PORTAL_LOCAL_PORT}`
}

/** Where the portal consumes the token and sets session cookies (tenant-specific host). */
export function portalPaymentHandoffConsumeUrl(school: ResolvedSchool, token: string): string {
  const encodedToken = encodeURIComponent(token)
  const origin = portalHandoffOrigin(school.schoolCode)
  return `${origin}/api/v1/school/portal/auth/mobile-handoff/${encodedToken}`
}

/** Single public API URL the mobile WebView opens; redirects to {@link portalPaymentHandoffConsumeUrl}. */
export function mobilePaymentHandoffEntryUrl(apiPublicBase: string, token: string): string {
  const base = apiPublicBase.replace(/\/$/, "")
  return `${base}/v1/mobile/portal/auth/payment-handoff/${encodeURIComponent(token)}`
}

export async function createPortalPaymentHandoff(school: ResolvedSchool, sessionId: string, apiPublicBase?: string) {
  const token = randomBytes(24).toString("base64url")
  const key = handoffKey(token)
  await getRedis().send("SET", [key, `${school.id}:${sessionId}`, "EX", String(HANDOFF_TTL_SECONDS)])

  const portalUrl = portalPaymentHandoffConsumeUrl(school, token)
  const expiresAt = new Date(Date.now() + HANDOFF_TTL_SECONDS * 1000).toISOString()
  const apiEntryUrl = apiPublicBase ? mobilePaymentHandoffEntryUrl(apiPublicBase, token) : undefined
  /** WebView opens tenant portal URL; portal sets cookies and redirects to /parent/fees or /student/fees. */
  return { url: portalUrl, expiresAt, portalUrl, apiEntryUrl }
}

export async function readPortalPaymentHandoff(token: string): Promise<{ schoolId: string; sessionId: string } | null> {
  const payload = await getRedis().send("GET", [handoffKey(token)])
  if (!payload || typeof payload !== "string") {
    return null
  }
  const [schoolId, sessionId] = payload.split(":")
  if (!schoolId || !sessionId) {
    return null
  }
  return { schoolId, sessionId }
}

export async function consumePortalPaymentHandoff(token: string): Promise<{ schoolId: string; sessionId: string } | null> {
  const key = handoffKey(token)
  const payload = await getRedis().send("GET", [key])
  if (!payload || typeof payload !== "string") {
    return null
  }
  await getRedis().send("DEL", [key])
  const [schoolId, sessionId] = payload.split(":")
  if (!schoolId || !sessionId) {
    return null
  }
  return { schoolId, sessionId }
}

export function resolveMobileApiPublicBase(req: {
  protocol: string
  get(name: string): string | undefined
}): string {
  const configured = env.MOBILE_API_PUBLIC_BASE_URL?.trim()
  if (configured) {
    return configured.replace(/\/$/, "")
  }
  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim()
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim()
  const proto = forwardedProto || req.protocol || "https"
  const host = forwardedHost || req.get("host")
  if (!host) {
    return `http://127.0.0.1:${env.PORT}`
  }
  return `${proto}://${host}`
}