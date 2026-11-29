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

export async function createPortalPaymentHandoff(school: ResolvedSchool, sessionId: string) {
  const token = randomBytes(24).toString("base64url")
  const key = `${HANDOFF_PREFIX}${token}`
  await getRedis().send("SET", [key, `${school.id}:${sessionId}`, "EX", String(HANDOFF_TTL_SECONDS)])

  const code = school.schoolCode.toLowerCase()
  const base =
    env.NODE_ENV === "production"
      ? `https://${code}.${env.SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN}`
      : `http://${code}.${env.SCHOOL_PORTAL_LOCAL_BASE_DOMAIN}:${env.SCHOOL_PORTAL_LOCAL_PORT}`

  const url = `${base}/api/v1/school/portal/auth/mobile-handoff/${encodeURIComponent(token)}`
  const expiresAt = new Date(Date.now() + HANDOFF_TTL_SECONDS * 1000).toISOString()
  return { url, expiresAt }
}

export async function consumePortalPaymentHandoff(token: string): Promise<{ schoolId: string; sessionId: string } | null> {
  const key = `${HANDOFF_PREFIX}${token}`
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