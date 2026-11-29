export type SessionApp = "platform_admin" | "school_admin" | "school_portal"

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name]
  if (!raw) {
    return fallback
  }
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback
}

export function accessTokenTtlSeconds(): number {
  return readPositiveInt("ACCESS_TOKEN_TTL_SECONDS", 600)
}

export function refreshGraceSeconds(): number {
  return readPositiveInt("SESSION_REFRESH_GRACE_SECONDS", 60)
}

export function reuseDetectionEnabled(): boolean {
  return (process.env.SESSION_REUSE_DETECTION_ENABLED ?? "true") === "true"
}

export function sessionPolicy(app: SessionApp): {
  idleTimeoutMs: number
  absoluteTimeoutMs: number
} {
  if (app === "platform_admin") {
    return {
      idleTimeoutMs:
        readPositiveInt("PLATFORM_ADMIN_IDLE_TIMEOUT_SECONDS", 30 * 60) * 1000,
      absoluteTimeoutMs:
        readPositiveInt("PLATFORM_ADMIN_ABSOLUTE_SESSION_SECONDS", 12 * 60 * 60) * 1000,
    }
  }
  if (app === "school_portal") {
    return {
      idleTimeoutMs:
        readPositiveInt("SCHOOL_PORTAL_IDLE_TIMEOUT_SECONDS", 12 * 60 * 60) * 1000,
      absoluteTimeoutMs:
        readPositiveInt("SCHOOL_PORTAL_ABSOLUTE_SESSION_SECONDS", 7 * 24 * 60 * 60) * 1000,
    }
  }
  return {
    idleTimeoutMs:
      readPositiveInt("SCHOOL_ADMIN_IDLE_TIMEOUT_SECONDS", 12 * 60 * 60) * 1000,
    absoluteTimeoutMs:
      readPositiveInt("SCHOOL_ADMIN_ABSOLUTE_SESSION_SECONDS", 7 * 24 * 60 * 60) * 1000,
  }
}

export function sessionDeadlines(
  app: SessionApp,
  now = Date.now(),
): { idleExpiresAt: Date; absoluteExpiresAt: Date } {
  const policy = sessionPolicy(app)
  return {
    idleExpiresAt: new Date(now + policy.idleTimeoutMs),
    absoluteExpiresAt: new Date(now + policy.absoluteTimeoutMs),
  }
}

export function extendIdleDeadline(app: SessionApp, now = Date.now()): Date {
  return new Date(now + sessionPolicy(app).idleTimeoutMs)
}

export function sessionIsValid(input: {
  expiresAt: Date
  absoluteExpiresAt: Date
  revokedAt: Date | null
  now?: number
}): boolean {
  const now = input.now ?? Date.now()
  if (input.revokedAt) {
    return false
  }
  return (
    input.expiresAt.getTime() > now &&
    input.absoluteExpiresAt.getTime() > now
  )
}

export function refreshCookieMaxAgeSeconds(absoluteExpiresAt: Date, now = Date.now()): number {
  const remaining = Math.floor((absoluteExpiresAt.getTime() - now) / 1000)
  return Math.max(60, remaining)
}