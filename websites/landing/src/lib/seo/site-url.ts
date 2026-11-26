/** Canonical production origin for the public marketing site (www + HTTPS). */
export const CANONICAL_PRODUCTION_URL = "https://www.mmkerp.com" as const

export const CANONICAL_HOST = "www.mmkerp.com" as const

/** Hostnames that must 301 to the canonical marketing site (when they hit this deployment). */
export const LEGACY_MARKETING_HOSTS = ["mmkerp.tech", "www.mmkerp.tech", "mmkerp.com"] as const

/**
 * Absolute site origin for metadata, sitemap, schema, and canonical URLs.
 * Production always uses the official domain unless NEXT_PUBLIC_SITE_URL overrides.
 */
export function resolveSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "")
  if (fromEnv) return fromEnv
  if (process.env.NODE_ENV === "production") return CANONICAL_PRODUCTION_URL
  return "http://localhost:3000"
}

export function resolveSiteHostname(): string {
  return new URL(resolveSiteUrl()).hostname
}

export function absoluteUrl(path: string, base: string = resolveSiteUrl()): string {
  return new URL(path, base).toString()
}