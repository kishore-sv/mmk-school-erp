import { and, desc, eq, sql } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { schoolPortalCustomDomains, schoolPortalPublicSettings, schools } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assetUrl } from "../../../storage/asset-url"
import { portalSeoSchema } from "../admissions/admission-portal-builder.schemas"
import {
  defaultPortalPublicSeo,
  PORTAL_PUBLIC_INDEX_PATHS,
  type PortalSeoPageKey,
} from "./portal-public-defaults"
import type { PortalPublicSettingsUpdate } from "./portal-public.schemas"

function hostnameOnly(rawHost: string): string {
  const trimmed = rawHost.trim().toLowerCase()
  const colon = trimmed.lastIndexOf(":")
  const hasPort = colon > -1 && /^\d+$/.test(trimmed.slice(colon + 1))
  return (hasPort ? trimmed.slice(0, colon) : trimmed).replace(/\.+$/g, "")
}

function formatSchoolAddress(school: ResolvedSchool): string {
  return [school.addressLine1, school.addressLine2, school.city, school.state, school.postalCode, school.country]
    .filter(Boolean)
    .join(", ")
}

async function verifiedPortalDomains(schoolId: string) {
  try {
    return await getDb()
      .select()
      .from(schoolPortalCustomDomains)
      .where(
        and(eq(schoolPortalCustomDomains.schoolId, schoolId), sql`${schoolPortalCustomDomains.verifiedAt} IS NOT NULL`),
      )
      .orderBy(desc(schoolPortalCustomDomains.isPrimary))
  } catch {
    return []
  }
}

export async function resolvePortalPrimaryOrigin(school: ResolvedSchool): Promise<string> {
  const domains = await verifiedPortalDomains(school.id)
  const primary = domains.find((row) => row.isPrimary) ?? domains[0]
  if (primary) {
    return `https://${primary.hostname}`
  }
  const base = env.SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN
  return `https://${school.schoolCode.toLowerCase()}.${base}`
}

async function resolveTrustedCanonicalUrl(
  school: ResolvedSchool,
  seoCanonical: string | undefined,
  primaryOrigin: string,
): Promise<string> {
  const candidate = seoCanonical?.trim()
  if (!candidate) {
    return primaryOrigin
  }
  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    return primaryOrigin
  }
  if (parsed.protocol !== "https:") {
    return primaryOrigin
  }
  const host = parsed.hostname.toLowerCase()
  const domains = await verifiedPortalDomains(school.id)
  const verifiedHosts = new Set(domains.map((row) => row.hostname.toLowerCase()))
  const defaultHost = new URL(primaryOrigin).hostname.toLowerCase()
  verifiedHosts.add(defaultHost)
  if (!verifiedHosts.has(host)) {
    return primaryOrigin
  }
  return `${parsed.protocol}//${parsed.host}`
}

function parseStoredSeo(raw: unknown, schoolName: string) {
  const merged = { ...defaultPortalPublicSeo(schoolName), ...(typeof raw === "object" && raw ? raw : {}) }
  const parsed = portalSeoSchema.safeParse(merged)
  return parsed.success ? parsed.data : defaultPortalPublicSeo(schoolName)
}

export async function getPublicPortalSite(school: ResolvedSchool, requestHost: string) {
  const db = getDb()
  let settingsRow: typeof schoolPortalPublicSettings.$inferSelect | null = null
  try {
    ;[settingsRow] = await db
      .select()
      .from(schoolPortalPublicSettings)
      .where(eq(schoolPortalPublicSettings.schoolId, school.id))
      .limit(1)
  } catch {
    settingsRow = null
  }

  const seo = parseStoredSeo(settingsRow?.seo, school.name)
  const primaryOrigin = await resolvePortalPrimaryOrigin(school)
  const canonicalOrigin = await resolveTrustedCanonicalUrl(school, seo.canonicalUrl || undefined, primaryOrigin)
  const requestHostname = hostnameOnly(requestHost)
  const indexable = seo.indexable !== false

  const logoUrl = await assetUrl(school.logoStorageKey)
  const bannerUrl = await assetUrl(school.bannerStorageKey)
  const ogImageUrl = seo.ogImageStorageKey ? await assetUrl(seo.ogImageStorageKey) : logoUrl
  const faviconUrl = seo.faviconStorageKey ? await assetUrl(seo.faviconStorageKey) : logoUrl

  const lastModified = settingsRow?.seoUpdatedAt ?? settingsRow?.updatedAt ?? null

  return {
    school: {
      schoolCode: school.schoolCode,
      name: school.name,
      email: school.email,
      phone: school.phone,
      website: school.website,
      description: school.description,
      address: formatSchoolAddress(school),
      logoUrl,
      bannerUrl,
    },
    portalIntro: settingsRow?.portalIntro?.trim() || null,
    seo: {
      ...seo,
      canonicalUrl: canonicalOrigin,
      ogImageUrl,
      faviconUrl,
    },
    indexable,
    publicPaths: [...PORTAL_PUBLIC_INDEX_PATHS],
    primaryOrigin: canonicalOrigin,
    requestHostname,
    seoUpdatedAt: lastModified?.toISOString() ?? null,
  }
}

export async function getPortalPublicSettingsForAdmin(school: ResolvedSchool) {
  const db = getDb()
  const [row] = await db
    .select()
    .from(schoolPortalPublicSettings)
    .where(eq(schoolPortalPublicSettings.schoolId, school.id))
    .limit(1)
  const seo = parseStoredSeo(row?.seo, school.name)
  const primaryOrigin = await resolvePortalPrimaryOrigin(school)
  return {
    portalIntro: row?.portalIntro ?? "",
    seo: { ...seo, canonicalUrl: seo.canonicalUrl || primaryOrigin },
    seoUpdatedAt: row?.seoUpdatedAt?.toISOString() ?? null,
    primaryOrigin,
  }
}

export async function updatePortalPublicSettings(
  school: ResolvedSchool,
  actorId: string,
  body: PortalPublicSettingsUpdate,
) {
  const db = getDb()
  const existing = await getPortalPublicSettingsForAdmin(school)
  const nextSeo = body.seo ? { ...existing.seo, ...body.seo } : existing.seo
  const parsedSeo = portalSeoSchema.parse(nextSeo)
  const portalIntro =
    body.portalIntro !== undefined ? (body.portalIntro.trim() ? body.portalIntro.trim() : null) : existing.portalIntro || null
  const now = new Date()

  await db
    .insert(schoolPortalPublicSettings)
    .values({
      schoolId: school.id,
      portalIntro,
      seo: parsedSeo,
      seoUpdatedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schoolPortalPublicSettings.schoolId,
      set: {
        portalIntro,
        seo: parsedSeo,
        seoUpdatedAt: now,
        updatedAt: now,
      },
    })

  await getDb()
    .update(schools)
    .set({ updatedAt: now })
    .where(eq(schools.id, school.id))

  return getPortalPublicSettingsForAdmin(school)
}

export function pageKeyForPath(pathname: string): PortalSeoPageKey | null {
  const normalized = pathname.replace(/\/+$/, "") || "/"
  if (normalized === "/" || normalized === "/login") {
    return "home"
  }
  if (normalized === "/parent/login") {
    return "parentLogin"
  }
  if (normalized === "/student/login") {
    return "studentLogin"
  }
  if (normalized === "/teacher/login") {
    return "teacherLogin"
  }
  return null
}