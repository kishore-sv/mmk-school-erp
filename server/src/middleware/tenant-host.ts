import type { RequestHandler } from "express"
import { eq, sql } from "drizzle-orm"

import { env } from "../config"
import { getDb } from "../db"
import { admissionPortalCustomDomains, schoolPortalCustomDomains, schools, tenants } from "../db/schema"
import { ApiError } from "../features/platform/errors"
import { parseTenantHost, schoolCodeMatches, type TenantApp } from "../tenant/host"

export type ResolvedSchool = {
  id: string
  tenantId: string
  tenantKey: string
  tenantStatus: "active" | "archived"
  schoolCode: string
  name: string
  status: "active" | "suspended" | "archived"
  email: string
  phone: string
  website: string | null
  description: string | null
  logoStorageKey: string | null
  bannerStorageKey: string | null
  addressLine1: string
  addressLine2: string | null
  city: string
  state: string
  postalCode: string
  country: string
  schoolType: string
  board: string | null
  timezone: string
  defaultLanguage: string
}

export function hostFromRequest(req: { header(name: string): string | undefined }): string {
  const forwarded = req.header("x-mmk-school-host")
  if (forwarded && forwarded.trim().length > 0) {
    return forwarded.trim()
  }
  return req.header("host") ?? ""
}

export async function resolveSchoolByCode(rawCode: string): Promise<ResolvedSchool | null> {
  const label = rawCode.trim().toLowerCase()
  if (!label || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) {
    return null
  }
  const [row] = await getDb()
    .select({
      school: schools,
      tenantKey: tenants.tenantKey,
      tenantStatus: tenants.status,
    })
    .from(schools)
    .innerJoin(tenants, eq(tenants.id, schools.tenantId))
    .where(sql`lower(${schools.schoolCode}) = ${label}`)
    .limit(1)
  if (!row || !schoolCodeMatches(row.school.schoolCode, label)) {
    return null
  }
  return {
    id: row.school.id,
    tenantId: row.school.tenantId,
    tenantKey: row.tenantKey,
    tenantStatus: row.tenantStatus,
    schoolCode: row.school.schoolCode,
    name: row.school.name,
    status: row.school.status,
    email: row.school.email,
    phone: row.school.phone,
    website: row.school.website,
    description: row.school.description,
    logoStorageKey: row.school.logoStorageKey,
    bannerStorageKey: row.school.bannerStorageKey,
    addressLine1: row.school.addressLine1,
    addressLine2: row.school.addressLine2,
    city: row.school.city,
    state: row.school.state,
    postalCode: row.school.postalCode,
    country: row.school.country,
    schoolType: row.school.schoolType,
    board: row.school.board,
    timezone: row.school.timezone,
    defaultLanguage: row.school.defaultLanguage,
  }
}

async function schoolRowToResolved(row: {
  school: typeof schools.$inferSelect
  tenantKey: string
  tenantStatus: "active" | "archived"
}): Promise<ResolvedSchool> {
  return {
    id: row.school.id,
    tenantId: row.school.tenantId,
    tenantKey: row.tenantKey,
    tenantStatus: row.tenantStatus,
    schoolCode: row.school.schoolCode,
    name: row.school.name,
    status: row.school.status,
    email: row.school.email,
    phone: row.school.phone,
    website: row.school.website,
    description: row.school.description,
    logoStorageKey: row.school.logoStorageKey,
    bannerStorageKey: row.school.bannerStorageKey,
    addressLine1: row.school.addressLine1,
    addressLine2: row.school.addressLine2,
    city: row.school.city,
    state: row.school.state,
    postalCode: row.school.postalCode,
    country: row.school.country,
    schoolType: row.school.schoolType,
    board: row.school.board,
    timezone: row.school.timezone,
    defaultLanguage: row.school.defaultLanguage,
  }
}

export async function resolveSchoolByPortalCustomDomain(rawHost: string): Promise<ResolvedSchool | null> {
  const parsedTenant = parseTenantHost(rawHost, tenantHostConfig())
  if (parsedTenant.ok) {
    return null
  }
  const hostname = hostnameOnly(rawHost)
  if (!hostname) {
    return null
  }
  let domainRow: { schoolId: string } | undefined
  try {
    ;[domainRow] = await getDb()
      .select({ schoolId: schoolPortalCustomDomains.schoolId })
      .from(schoolPortalCustomDomains)
      .where(
        sql`lower(${schoolPortalCustomDomains.hostname}) = ${hostname} AND ${schoolPortalCustomDomains.verifiedAt} IS NOT NULL`,
      )
      .limit(1)
  } catch {
    return null
  }
  if (!domainRow) {
    return null
  }
  const [row] = await getDb()
    .select({
      school: schools,
      tenantKey: tenants.tenantKey,
      tenantStatus: tenants.status,
    })
    .from(schools)
    .innerJoin(tenants, eq(tenants.id, schools.tenantId))
    .where(eq(schools.id, domainRow.schoolId))
    .limit(1)
  if (!row) {
    return null
  }
  return schoolRowToResolved(row)
}

export async function resolveSchoolFromHost(rawHost: string, app: TenantApp): Promise<ResolvedSchool | null> {
  if (app === "admissions") {
    const custom = await resolveSchoolByAdmissionCustomDomain(rawHost)
    if (custom) {
      return custom
    }
  }
  if (app === "portal") {
    const custom = await resolveSchoolByPortalCustomDomain(rawHost)
    if (custom) {
      return custom
    }
  }
  const parsed = parseTenantHost(rawHost, tenantHostConfig())
  if (!parsed.ok || parsed.app !== app) {
    return null
  }
  const [row] = await getDb()
    .select({
      school: schools,
      tenantKey: tenants.tenantKey,
      tenantStatus: tenants.status,
    })
    .from(schools)
    .innerJoin(tenants, eq(tenants.id, schools.tenantId))
    .where(sql`lower(${schools.schoolCode}) = ${parsed.label}`)
    .limit(1)
  if (!row || !schoolCodeMatches(row.school.schoolCode, parsed.label)) {
    return null
  }
  return schoolRowToResolved(row)
}

function tenantHostConfig() {
  return {
    schoolAdminLocalBaseDomain: env.SCHOOL_ADMIN_LOCAL_BASE_DOMAIN,
    schoolPortalLocalBaseDomain: env.SCHOOL_PORTAL_LOCAL_BASE_DOMAIN,
    schoolAdminProductionBaseDomain: env.SCHOOL_ADMIN_PRODUCTION_BASE_DOMAIN,
    schoolPortalProductionBaseDomain: env.SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN,
    schoolAdmissionsProductionBaseDomain: env.SCHOOL_ADMISSIONS_PRODUCTION_BASE_DOMAIN,
    schoolAdminLocalPort: env.SCHOOL_ADMIN_LOCAL_PORT,
    portalLocalPort: env.SCHOOL_PORTAL_LOCAL_PORT,
    admissionsLocalPort: env.SCHOOL_ADMISSIONS_LOCAL_PORT,
  }
}

function hostnameOnly(rawHost: string): string {
  const trimmed = rawHost.trim().toLowerCase()
  const colon = trimmed.lastIndexOf(":")
  const hasPort = colon > -1 && /^\d+$/.test(trimmed.slice(colon + 1))
  return (hasPort ? trimmed.slice(0, colon) : trimmed).replace(/\.+$/g, "")
}

async function resolveSchoolByAdmissionCustomDomain(rawHost: string): Promise<ResolvedSchool | null> {
  const parsedTenant = parseTenantHost(rawHost, tenantHostConfig())
  if (parsedTenant.ok) {
    return null
  }
  const hostname = hostnameOnly(rawHost)
  if (!hostname) {
    return null
  }
  let domainRow: { schoolId: string } | undefined
  try {
    ;[domainRow] = await getDb()
      .select({ schoolId: admissionPortalCustomDomains.schoolId })
      .from(admissionPortalCustomDomains)
      .where(
        sql`lower(${admissionPortalCustomDomains.hostname}) = ${hostname} AND ${admissionPortalCustomDomains.verifiedAt} IS NOT NULL`,
      )
      .limit(1)
  } catch {
    return null
  }
  if (!domainRow) {
    return null
  }
  const [row] = await getDb()
    .select({
      school: schools,
      tenantKey: tenants.tenantKey,
      tenantStatus: tenants.status,
    })
    .from(schools)
    .innerJoin(tenants, eq(tenants.id, schools.tenantId))
    .where(eq(schools.id, domainRow.schoolId))
    .limit(1)
  if (!row) {
    return null
  }
  return schoolRowToResolved(row)
}

export function requireSchoolHost(app: TenantApp = "school-admin"): RequestHandler {
  return async (req, _res, next) => {
    try {
      const host = hostFromRequest(req)
      const parsed = parseTenantHost(host, tenantHostConfig())
      if (parsed.ok && parsed.app !== app) {
        throw new ApiError(404, "NOT_FOUND", "Not found.")
      }
      if (!parsed.ok && app !== "portal") {
        throw new ApiError(404, "NOT_FOUND", "Not found.")
      }
      const school = await resolveSchoolFromHost(host, app)
      if (!school) {
        throw new ApiError(404, "NOT_FOUND", "Not found.")
      }
      req.tenantApp = app
      req.school = school
      next()
    } catch (error) {
      next(error)
    }
  }
}

export function requireTenantHost(): RequestHandler {
  return async (req, _res, next) => {
    try {
      const host = hostFromRequest(req)
      const parsed = parseTenantHost(host, tenantHostConfig())
      if (parsed.ok) {
        const school = await resolveSchoolFromHost(host, parsed.app)
        if (!school) {
          throw new ApiError(404, "NOT_FOUND", "Not found.")
        }
        req.tenantApp = parsed.app
        req.school = school
        next()
        return
      }
      const customAdmissions = await resolveSchoolByAdmissionCustomDomain(host)
      if (customAdmissions) {
        req.tenantApp = "admissions"
        req.school = customAdmissions
        next()
        return
      }
      const customPortal = await resolveSchoolByPortalCustomDomain(host)
      if (customPortal) {
        req.tenantApp = "portal"
        req.school = customPortal
        next()
        return
      }
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    } catch (error) {
      next(error)
    }
  }
}

/** Teacher/student/parent portal public SEO — portal host or verified custom domain; school-admin allowed in tests. */
export function requirePortalTenant(): RequestHandler {
  return async (req, _res, next) => {
    try {
      const host = hostFromRequest(req)
      let school = await resolveSchoolFromHost(host, "portal")
      if (!school) {
        school = await resolveSchoolFromHost(host, "school-admin")
      }
      if (!school) {
        throw new ApiError(404, "NOT_FOUND", "Not found.")
      }
      req.school = school
      req.tenantApp = "portal"
      next()
    } catch (error) {
      next(error)
    }
  }
}

/** Admissions public site and applicant APIs — school-admin host allowed for integration tests. */
export function requireAdmissionsTenant(): RequestHandler {
  return async (req, _res, next) => {
    try {
      const host = hostFromRequest(req)
      let school = await resolveSchoolFromHost(host, "admissions")
      if (!school) {
        school = await resolveSchoolFromHost(host, "school-admin")
      }
      if (!school) {
        throw new ApiError(404, "NOT_FOUND", "Not found.")
      }
      req.school = school
      req.tenantApp = "admissions"
      next()
    } catch (error) {
      next(error)
    }
  }
}

export function requireSchoolAvailable(): RequestHandler {
  return (req, _res, next) => {
    const school = req.school
    if (!school || school.status !== "active" || school.tenantStatus !== "active") {
      next(new ApiError(403, "SCHOOL_UNAVAILABLE", "This school account is not available."))
      return
    }
    next()
  }
}
