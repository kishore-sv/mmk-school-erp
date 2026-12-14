import { resolveSchoolByCode } from "../../middleware/tenant-host"
import { ApiError } from "../platform/errors"
import { assetUrl } from "../../storage/asset-url"
import { schoolCodeSchema } from "./schemas"

const LOOKUP_WINDOW_MS = 15 * 60 * 1000
const LOOKUP_LIMIT = 30

const lookupAttempts = new Map<string, { count: number; since: number }>()

function rateLimitKey(ip: string): string {
  return ip
}

function assertLookupRateLimit(ip: string): void {
  const key = rateLimitKey(ip)
  const now = Date.now()
  const entry = lookupAttempts.get(key)
  if (!entry || now - entry.since > LOOKUP_WINDOW_MS) {
    lookupAttempts.set(key, { count: 1, since: now })
    return
  }
  entry.count += 1
  if (entry.count > LOOKUP_LIMIT) {
    throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Try again later.")
  }
}

export async function publicSchoolByCode(codeInput: string, ipAddress: string) {
  const code = schoolCodeSchema.parse(codeInput)
  assertLookupRateLimit(ipAddress)

  const school = await resolveSchoolByCode(code)
  if (!school) {
    throw new ApiError(404, "SCHOOL_NOT_FOUND", "No school was found for that code.")
  }

  const available = school.status === "active" && school.tenantStatus === "active"
  if (!available) {
    throw new ApiError(403, "SCHOOL_UNAVAILABLE", "This school account is not available.")
  }

  let logoUrl: string | null = null
  const logoKey = school.logoStorageKey
  if (logoKey && /^https?:\/\//i.test(logoKey)) {
    logoUrl = logoKey
  } else if (logoKey) {
    try {
      logoUrl = await Promise.race([
        assetUrl(logoKey),
        new Promise<null>((resolve) => {
          setTimeout(() => resolve(null), 2_500)
        }),
      ])
    } catch {
      logoUrl = null
    }
  }
  return {
    schoolCode: school.schoolCode,
    name: school.name,
    logoUrl,
    status: school.status,
  }
}

/** Ensures school code maps to a row (used before attaching req.school on mobile routes). */
export async function attachSchoolByCode(codeInput: string) {
  const code = schoolCodeSchema.parse(codeInput)
  const school = await resolveSchoolByCode(code)
  if (!school) {
    throw new ApiError(404, "SCHOOL_NOT_FOUND", "No school was found for that code.")
  }
  return school
}