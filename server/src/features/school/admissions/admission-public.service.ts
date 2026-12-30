import { and, desc, eq, inArray } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  admissionCycles,
  admissionPortalSite,
  grades,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { assetUrl } from "../../../storage/asset-url"
import { draftSettingsSchema } from "./admission-portal-builder.schemas"
import {
  defaultFormConfig,
  defaultPortalSeo,
  defaultPortalSettings,
  type AdmissionPortalDraftSettings,
  type AdmissionPublishedFormConfig,
} from "./admission-portal-defaults"
import { buildPublishedStandardWebsite } from "./admission-website-publish.service"
import { ensureStandardWebsiteDraft } from "./admission-website-model"
import { getEffectiveEnabledKeys } from "../../entitlements/entitlements.service"

async function platformEntitlementFlags(schoolId: string) {
  const { enabledKeys } = await getEffectiveEnabledKeys(schoolId)
  return {
    publicWebsite:
      enabledKeys.has("public_website") ||
      enabledKeys.has("website_cms") ||
      enabledKeys.has("website_publish"),
    admissions:
      enabledKeys.has("admissions") ||
      enabledKeys.has("applications") ||
      enabledKeys.has("applicant_applications"),
  }
}

function publishedPortalSettings(
  row: typeof admissionPortalSite.$inferSelect | null | undefined,
  schoolName: string,
): AdmissionPortalDraftSettings {
  const fallback = { general: defaultPortalSettings(), seo: defaultPortalSeo(schoolName) }
  const parsed = draftSettingsSchema.safeParse(row?.publishedSettings ?? fallback)
  return parsed.success ? parsed.data : fallback
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function admissionsOpenForCycle(cycle: {
  status: string
  opensOn: string | null
  closesOn: string | null
}): boolean {
  if (cycle.status !== "open") {
    return false
  }
  const today = todayIso()
  if (cycle.opensOn && cycle.opensOn > today) {
    return false
  }
  if (cycle.closesOn && cycle.closesOn < today) {
    return false
  }
  return true
}

/** Whether new applications may be started (portal toggle + cycle / academic-year window). */
export function computeAdmissionsOpen(params: {
  applicationsEnabled: boolean
  cycle: { status: string; opensOn: string | null; closesOn: string | null } | null
  activeYear: { admissionStartDate: string | null; admissionEndDate: string | null } | null
}): boolean {
  if (params.applicationsEnabled === false) {
    return false
  }
  if (params.cycle) {
    return admissionsOpenForCycle(params.cycle)
  }
  if (params.activeYear?.admissionStartDate && params.activeYear.admissionEndDate) {
    const today = todayIso()
    return today >= params.activeYear.admissionStartDate && today <= params.activeYear.admissionEndDate
  }
  return false
}

export async function assertNewApplicationsAllowed(school: ResolvedSchool) {
  const context = await getAdmissionPortalContext(school)
  if (!context.admissionsOpen) {
    throw new ApiError(409, "ADMISSIONS_CLOSED", "New applications are not being accepted right now.")
  }
}

export async function getPublishedAdmissionWebsite(school: ResolvedSchool) {
  const db = getDb()
  const [row] = await db
    .select()
    .from(admissionPortalSite)
    .where(eq(admissionPortalSite.schoolId, school.id))
    .limit(1)
  const settings = publishedPortalSettings(row, school.name)
  const websiteSource = row?.publishedWebsite
    ? row.publishedWebsite
    : ensureStandardWebsiteDraft(row?.draftWebsite ?? null, school.name, school.description)
  const published = await buildPublishedStandardWebsite(school, websiteSource)
  const defaultAddress = [school.addressLine1, school.addressLine2, school.city, school.state, school.postalCode, school.country]
    .filter(Boolean)
    .join(", ")
  const logoUrl = await assetUrl(school.logoStorageKey)
  const bannerUrl = await assetUrl(school.bannerStorageKey)
  const platformFeatures = await platformEntitlementFlags(school.id)
  return {
    platformFeatures,
    school: {
      name: school.name,
      schoolCode: school.schoolCode,
      email: settings.general.publicEnquiryEmail?.trim() || school.email,
      phone: settings.general.contactPhone?.trim() || school.phone,
      website: school.website,
      description: school.description,
      logoUrl,
      bannerUrl,
      address: settings.general.contactAddress?.trim() || defaultAddress,
    },
    website: published,
    settings: settings.general,
    seo: {
      ...settings.seo,
      ogImageUrl: settings.seo.ogImageStorageKey ? await assetUrl(settings.seo.ogImageStorageKey) : logoUrl,
      faviconUrl: settings.seo.faviconStorageKey ? await assetUrl(settings.seo.faviconStorageKey) : logoUrl,
    },
    publishedAt: row?.publishedAt?.toISOString() ?? null,
    publicationVersion: row?.publicationVersion ?? 0,
  }
}

export async function getAdmissionPortalContext(school: ResolvedSchool) {
  const db = getDb()
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, school.id), eq(academicYears.status, "active")))
    .orderBy(desc(academicYears.startDate))
    .limit(1)

  let cycle: (typeof admissionCycles.$inferSelect) | null = null
  if (activeYear) {
    const [found] = await db
      .select()
      .from(admissionCycles)
      .where(and(eq(admissionCycles.schoolId, school.id), eq(admissionCycles.academicYearId, activeYear.id)))
      .limit(1)
    cycle = found ?? null
  }

  const site = await db
    .select()
    .from(admissionPortalSite)
    .where(eq(admissionPortalSite.schoolId, school.id))
    .then((rows) => rows[0] ?? null)

  const formConfig =
    (site?.publishedFormConfig as AdmissionPublishedFormConfig | null) ??
    defaultFormConfig(site?.publishedFormVersion ?? 1)
  const formVersion = site?.publishedFormVersion ?? 1

  const eligibleGradeIds = (cycle?.eligibleGradeIds as string[] | null) ?? []
  const gradeRows =
    eligibleGradeIds.length > 0
      ? await db
          .select({ id: grades.id, name: grades.name, displayOrder: grades.displayOrder })
          .from(grades)
          .where(and(eq(grades.schoolId, school.id), inArray(grades.id, eligibleGradeIds)))
          .orderBy(grades.displayOrder)
      : await db
          .select({ id: grades.id, name: grades.name, displayOrder: grades.displayOrder })
          .from(grades)
          .where(and(eq(grades.schoolId, school.id), eq(grades.status, "active")))
          .orderBy(grades.displayOrder)

  const applicationFeeEnabled = Boolean(cycle?.applicationFeeEnabled)
  const portalSettings = publishedPortalSettings(site, school.name)

  const admissionsOpen = computeAdmissionsOpen({
    applicationsEnabled: portalSettings.general.applicationsEnabled !== false,
    cycle: cycle ? { status: cycle.status, opensOn: cycle.opensOn, closesOn: cycle.closesOn } : null,
    activeYear: activeYear
      ? { admissionStartDate: activeYear.admissionStartDate, admissionEndDate: activeYear.admissionEndDate }
      : null,
  })

  const gradeFeeOverrides = (cycle?.gradeFeeOverrides as Record<string, number> | null) ?? {}
  const websiteDraft = ensureStandardWebsiteDraft(
    site?.publishedWebsite ?? site?.draftWebsite ?? null,
    school.name,
    school.description,
  )

  const platformFeatures = await platformEntitlementFlags(school.id)

  return {
    platformFeatures,
    school: {
      name: school.name,
      schoolCode: school.schoolCode,
      logoUrl: await assetUrl(school.logoStorageKey),
    },
    portalTheme: websiteDraft.theme,
    academicYear: activeYear
      ? {
          id: activeYear.id,
          name: activeYear.name,
          admissionStartDate: activeYear.admissionStartDate,
          admissionEndDate: activeYear.admissionEndDate,
        }
      : null,
    cycle: cycle
      ? {
          status: cycle.status,
          opensOn: cycle.opensOn,
          closesOn: cycle.closesOn,
          applicationFeeEnabled,
          defaultApplicationFeePaise: cycle.defaultApplicationFeePaise,
        }
      : null,
    admissionsOpen,
    applicationFeesEnabled: applicationFeeEnabled,
    eligibleClasses: gradeRows.map((g) => ({
      id: g.id,
      name: g.name,
      applicationFeePaise:
        applicationFeeEnabled && gradeFeeOverrides[g.id] != null
          ? gradeFeeOverrides[g.id]
          : cycle?.defaultApplicationFeePaise ?? null,
    })),
    formConfig,
    formConfigVersion: formVersion,
  }
}