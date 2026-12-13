import { ApiError } from "../../platform/errors"

const WINDOW_MS = 15 * 60 * 1000
const LIMIT = 20

const attempts = new Map<string, { count: number; since: number }>()

export function assertPublicContactRateLimit(ip: string, schoolId: string): void {
  const key = `${schoolId}:${ip || "unknown"}`
  const now = Date.now()
  const entry = attempts.get(key)
  if (!entry || now - entry.since > WINDOW_MS) {
    attempts.set(key, { count: 1, since: now })
    return
  }
  entry.count += 1
  if (entry.count > LIMIT) {
    throw new ApiError(429, "RATE_LIMITED", "Too many contact submissions. Try again later.")
  }
}