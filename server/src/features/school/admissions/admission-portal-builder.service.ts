import { randomUUID } from "node:crypto"

import { and, desc, eq, sql } from "drizzle-orm"
import type { z } from "zod"

import { env } from "../../../config"
import { getDb } from "../../../db"
import {
  academicYears,
  admissionCycles,
  admissionPortalCustomDomains,
  admissionPortalPublicationHistory,
  admissionPortalSite,
  grades,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import {
  defaultFormConfig,
  defaultPortalSeo,
  defaultPortalSettings,
  defaultPublishedWebsite,
  ensureSectionIds,
  type AdmissionPortalDraftSettings,
  type AdmissionPublishedFormConfig,
  type AdmissionPublishedWebsite,
} from "./admission-portal-defaults"
import {
  admissionCycleBodySchema,
  customDomainBodySchema,
  draftFormConfigSchema,
  draftSettingsSchema,
  patchDraftSchema,
  standardWebsiteDraftSchema,
} from "./admission-portal-builder.schemas"
import { assetUrl } from "../../../storage/asset-url"
import { buildPublishedStandardWebsite, loadStorageKeysForSchool } from "./admission-website-publish.service"
import {
  ensureStandardWebsiteDraft,
  isStandardWebsiteDraft,
  migrateLegacyWebsiteToStandard,
  type AdmissionLegacyWebsiteDraft,
} from "./admission-website-model"
import { ADMISSION_WEBSITE_TEMPLATES } from "./admission-portal-templates"
import { defaultAdmissionsPublicUrl } from "./admission-portal-public-url"
import { resolveAdmissionDomainTxt } from "./admission-domain-dns"
import { invalidateAdmissionPortalSiteCache } from "./admission-portal-revalidate"

async function ensureSiteRow(school: ResolvedSchool) {
  const db = getDb()
  const [row] = await db.select().from(admissionPortalSite).where(eq(admissionPortalSite.schoolId, school.id)).limit(1)
  if (row) {
    return row
  }
  const draftWebsite = defaultPublishedWebsite(school.name, school.description)
  const draftSettings: AdmissionPortalDraftSettings = {
    general: { ...defaultPortalSettings(), publicEnquiryEmail: school.email, contactPhone: school.phone, contactAddress: [school.addressLine1, school.city, school.state].filter(Boolean).join(", ") },
    seo: defaultPortalSeo(school.name),
  }
  const [created] = await db
    .insert(admissionPortalSite)
    .values({
      schoolId: school.id,
      draftWebsite,
      draftFormConfig: defaultFormConfig(1),
      draftSettings,
    })
    .returning()
  return created!
}

function hasUnpublishedChanges(row: typeof admissionPortalSite.$inferSelect): boolean {
  return (
    JSON.stringify(row.draftWebsite) !== JSON.stringify(row.publishedWebsite ?? null) ||
    JSON.stringify(row.draftFormConfig) !== JSON.stringify(row.publishedFormConfig ?? null) ||
    JSON.stringify(row.draftSettings) !== JSON.stringify(row.publishedSettings ?? null)
  )
}

function validatePublishDraft(row: typeof admissionPortalSite.$inferSelect, school: ResolvedSchool) {
  const website = ensureStandardWebsiteDraft(row.draftWebsite, school.name, school.description)
  standardWebsiteDraftSchema.parse(website)
  const form = draftFormConfigSchema.parse(row.draftFormConfig)
  const settings = draftSettingsSchema.parse(row.draftSettings ?? { general: defaultPortalSettings(), seo: defaultPortalSeo("") })
  if (!website.home.hero.enabled || !website.home.hero.headline.trim()) {
    throw new ApiError(400, "VALIDATION_ERROR", "Add a homepage hero headline before publishing.")
  }
  if (!website.home.hero.imageStorageKey?.trim() && !school.bannerStorageKey) {
    throw new ApiError(400, "VALIDATION_ERROR", "Add a homepage hero image or school banner before publishing.")
  }
  const contactEmail = settings.general.publicEnquiryEmail?.trim() || school.email
  const contactPhone = settings.general.contactPhone?.trim() || school.phone
  const contactAddress =
    settings.general.contactAddress?.trim() ||
    [school.addressLine1, school.city, school.state].filter(Boolean).join(", ")
  if (!contactEmail || !contactPhone || !contactAddress) {
    throw new ApiError(400, "VALIDATION_ERROR", "Complete contact email, phone, and address before publishing.")
  }
  if (!school.logoStorageKey) {
    throw new ApiError(400, "VALIDATION_ERROR", "Upload a school logo in School Setup before publishing.")
  }
  const enabledFields = form.fields.filter((f) => f.enabled !== false)
  if (enabledFields.length < 3) {
    throw new ApiError(400, "VALIDATION_ERROR", "Enable at least three application form fields before publishing.")
  }
  if (!settings.general.websiteEnabled) {
    throw new ApiError(400, "VALIDATION_ERROR", "The public website is disabled in settings.")
  }
  if (!website.pages.home.enabled || !website.pages.contact.enabled) {
    throw new ApiError(400, "VALIDATION_ERROR", "Home and Contact pages must remain enabled.")
  }
}

export async function getPortalBuilderState(school: ResolvedSchool) {
  const row = await ensureSiteRow(school)
  const db = getDb()

  const [years, gradeRows, cycles, domains] = await Promise.all([
    db.select().from(academicYears).where(eq(academicYears.schoolId, school.id)).orderBy(desc(academicYears.startDate)),
    db.select({ id: grades.id, name: grades.name, displayOrder: grades.displayOrder }).from(grades).where(and(eq(grades.schoolId, school.id), eq(grades.status, "active"))).orderBy(grades.displayOrder),
    db.select().from(admissionCycles).where(eq(admissionCycles.schoolId, school.id)).orderBy(desc(admissionCycles.updatedAt)),
    db.select().from(admissionPortalCustomDomains).where(eq(admissionPortalCustomDomains.schoolId, school.id)).orderBy(desc(admissionPortalCustomDomains.createdAt)),
  ])

  const primaryDomain = domains.find((d) => d.isPrimary && d.verifiedAt) ?? domains.find((d) => d.verifiedAt)
  const publicUrl = primaryDomain ? `https://${primaryDomain.hostname}` : defaultAdmissionsPublicUrl(school.schoolCode, env)

  return {
    school: { name: school.name, schoolCode: school.schoolCode },
    urls: {
      defaultMmk: defaultAdmissionsPublicUrl(school.schoolCode, env),
      publicUrl,
    },
    publication: {
      hasPublished: Boolean(row.publishedWebsite),
      hasUnpublishedChanges: hasUnpublishedChanges(row),
      publishedAt: row.publishedAt?.toISOString() ?? null,
      draftUpdatedAt: row.draftUpdatedAt.toISOString(),
      publicationVersion: row.publicationVersion,
      publishedFormVersion: row.publishedFormVersion,
    },
    draft: {
      website: ensureStandardWebsiteDraft(row.draftWebsite, school.name, school.description),
      formConfig: row.draftFormConfig,
      settings: row.draftSettings,
    },
    published: {
      website: row.publishedWebsite,
      formConfig: row.publishedFormConfig,
      settings: row.publishedSettings,
    },
    templates: ADMISSION_WEBSITE_TEMPLATES.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      thumbnailAccent: t.thumbnailAccent,
    })),
    academicYears: years.map((y) => ({
      id: y.id,
      name: y.name,
      status: y.status,
      admissionStartDate: y.admissionStartDate,
      admissionEndDate: y.admissionEndDate,
    })),
    grades: gradeRows,
    cycles: cycles.map((c) => ({
      id: c.id,
      academicYearId: c.academicYearId,
      status: c.status,
      opensOn: c.opensOn,
      closesOn: c.closesOn,
      applicationFeeEnabled: c.applicationFeeEnabled,
      defaultApplicationFeePaise: c.defaultApplicationFeePaise,
      gradeFeeOverrides: c.gradeFeeOverrides,
      eligibleGradeIds: c.eligibleGradeIds,
      defaultCorrectionDeadlineDays: c.defaultCorrectionDeadlineDays,
      updatedAt: c.updatedAt.toISOString(),
    })),
    domains: domains.map((d) => ({
      id: d.id,
      hostname: d.hostname,
      isPrimary: d.isPrimary,
      verificationStatus: d.verificationStatus,
      sslStatus: d.sslStatus,
      dnsRecordType: d.dnsRecordType,
      dnsHost: d.dnsHost,
      dnsValue: d.dnsValue,
      verifiedAt: d.verifiedAt?.toISOString() ?? null,
    })),
  }
}

export async function patchPortalBuilderDraft(
  school: ResolvedSchool,
  body: z.infer<typeof patchDraftSchema>,
) {
  const row = await ensureSiteRow(school)
  const db = getDb()
  let draftWebsite = ensureStandardWebsiteDraft(row.draftWebsite, school.name, school.description)
  let draftFormConfig = row.draftFormConfig as AdmissionPublishedFormConfig
  let draftSettings = row.draftSettings as AdmissionPortalDraftSettings

  if (body.templateId) {
    draftWebsite = ensureStandardWebsiteDraft(draftWebsite, school.name, school.description)
  }
  if (body.website) {
    if (isStandardWebsiteDraft(body.website)) {
      draftWebsite = body.website
    } else if ("sections" in body.website && Array.isArray(body.website.sections)) {
      const legacy = body.website as AdmissionLegacyWebsiteDraft
      draftWebsite = migrateLegacyWebsiteToStandard(
        {
          templateId: legacy.templateId ?? "classic",
          theme: legacy.theme,
          sections: ensureSectionIds(legacy.sections),
        },
        school.name,
        school.description,
      )
    } else {
      draftWebsite = ensureStandardWebsiteDraft(body.website, school.name, school.description)
    }
  }
  if (body.formConfig) {
    draftFormConfig = { ...draftFormConfig, ...body.formConfig, version: draftFormConfig.version || 1 }
  }
  if (body.settings) {
    draftSettings = draftSettingsSchema.parse({
      general: { ...draftSettings.general, ...body.settings.general },
      seo: { ...draftSettings.seo, ...body.settings.seo },
    })
  }

  const [updated] = await db
    .update(admissionPortalSite)
    .set({
      draftWebsite,
      draftFormConfig,
      draftSettings,
      draftUpdatedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(admissionPortalSite.schoolId, school.id))
    .returning()

  return { draftUpdatedAt: updated!.draftUpdatedAt.toISOString(), hasUnpublishedChanges: hasUnpublishedChanges(updated!) }
}

export async function publishPortalBuilder(
  school: ResolvedSchool,
  adminId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(admissionPortalSite).where(eq(admissionPortalSite.schoolId, school.id)).limit(1)
    if (!row) {
      throw new ApiError(404, "NOT_FOUND", "Portal configuration not found.")
    }
    validatePublishDraft(row, school)

    const normalizedDraft = ensureStandardWebsiteDraft(row.draftWebsite, school.name, school.description)
    const publishedWebsite = await buildPublishedStandardWebsite(school, normalizedDraft)
    const heroKeys = [
      normalizedDraft.home.hero.imageStorageKey,
      normalizedDraft.home.hero.videoStorageKey,
      normalizedDraft.home.hero.videoPosterStorageKey,
    ].filter((key): key is string => Boolean(key?.trim()))
    if (heroKeys.length > 0) {
      const existingKeys = await loadStorageKeysForSchool(school.id, heroKeys)
      for (const key of heroKeys) {
        if (!existingKeys.has(key)) {
          throw new ApiError(400, "VALIDATION_ERROR", "One or more homepage media files are missing or incomplete.")
        }
      }
    }

    const previousFormVersion = row.publishedFormVersion
    const formChanged = JSON.stringify(row.draftFormConfig) !== JSON.stringify(row.publishedFormConfig ?? null)
    const nextFormVersion = formChanged ? previousFormVersion + 1 : previousFormVersion
    const nextPublicationVersion = row.publicationVersion + 1

    const draftForm = row.draftFormConfig as AdmissionPublishedFormConfig
    const publishedForm: AdmissionPublishedFormConfig = { ...draftForm, version: nextFormVersion || 1 }

    const [updated] = await tx
      .update(admissionPortalSite)
      .set({
        publishedWebsite,
        draftWebsite: normalizedDraft,
        publishedFormConfig: publishedForm,
        publishedSettings: row.draftSettings,
        publishedFormVersion: nextFormVersion || 1,
        publicationVersion: nextPublicationVersion,
        publishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(admissionPortalSite.schoolId, school.id))
      .returning()

    await tx.insert(admissionPortalPublicationHistory).values({
      schoolId: school.id,
      publicationVersion: nextPublicationVersion,
      snapshot: {
        website: publishedWebsite,
        formConfig: publishedForm,
        settings: row.draftSettings,
      },
      publishedByAdminId: adminId,
    })

    await insertSchoolAudit(tx, {
      schoolId: school.id,
      actorAdminId: adminId,
      action: "admission.portal_published",
      entityType: "admission_portal_site",
      entityId: school.id,
      afterData: { publicationVersion: nextPublicationVersion, formVersion: nextFormVersion || 1 },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })

    const liveSiteCacheInvalidated = await invalidateAdmissionPortalSiteCache(
      school.schoolCode,
      nextPublicationVersion,
    )
    return {
      publishedAt: updated!.publishedAt!.toISOString(),
      publicationVersion: nextPublicationVersion,
      publishedFormVersion: nextFormVersion || 1,
      liveSiteCacheInvalidated,
    }
  })
}

export async function getPortalBuilderPreview(school: ResolvedSchool) {
  const row = await ensureSiteRow(school)
  const draft = ensureStandardWebsiteDraft(row.draftWebsite, school.name, school.description)
  const settings = row.draftSettings as AdmissionPortalDraftSettings
  const publishedWebsite = await buildPublishedStandardWebsite(school, draft)
  return {
    draft: true,
    publicationVersion: row.publicationVersion,
    school: {
      name: school.name,
      schoolCode: school.schoolCode,
      email: settings.general.publicEnquiryEmail?.trim() || school.email,
      phone: settings.general.contactPhone?.trim() || school.phone,
      address:
        settings.general.contactAddress?.trim() ||
        [school.addressLine1, school.addressLine2, school.city, school.state, school.postalCode, school.country]
          .filter(Boolean)
          .join(", "),
      description: school.description,
      logoUrl: await assetUrl(school.logoStorageKey),
      bannerUrl: await assetUrl(school.bannerStorageKey),
    },
    website: publishedWebsite,
    settings: settings.general,
    seo: settings.seo,
  }
}

export async function upsertAdmissionCycle(school: ResolvedSchool, body: z.infer<typeof admissionCycleBodySchema>) {
  const db = getDb()
  const [existing] = await db
    .select()
    .from(admissionCycles)
    .where(and(eq(admissionCycles.schoolId, school.id), eq(admissionCycles.academicYearId, body.academicYearId)))
    .limit(1)

  const values = {
    schoolId: school.id,
    academicYearId: body.academicYearId,
    status: body.status ?? existing?.status ?? "draft",
    opensOn: body.opensOn ?? existing?.opensOn ?? null,
    closesOn: body.closesOn ?? existing?.closesOn ?? null,
    applicationFeeEnabled: body.applicationFeeEnabled ?? existing?.applicationFeeEnabled ?? false,
    defaultApplicationFeePaise: body.defaultApplicationFeePaise ?? existing?.defaultApplicationFeePaise ?? null,
    gradeFeeOverrides: body.gradeFeeOverrides ?? existing?.gradeFeeOverrides ?? {},
    eligibleGradeIds: body.eligibleGradeIds ?? existing?.eligibleGradeIds ?? [],
    defaultCorrectionDeadlineDays: body.defaultCorrectionDeadlineDays ?? existing?.defaultCorrectionDeadlineDays ?? null,
    updatedAt: new Date(),
  }

  if (existing) {
    const [updated] = await db.update(admissionCycles).set(values).where(eq(admissionCycles.id, existing.id)).returning()
    return updated!
  }
  const [created] = await db.insert(admissionCycles).values(values).returning()
  return created!
}

export async function addCustomDomain(school: ResolvedSchool, body: z.infer<typeof customDomainBodySchema>) {
  const hostname = body.hostname
  const db = getDb()
  const [taken] = await db
    .select({ schoolId: admissionPortalCustomDomains.schoolId })
    .from(admissionPortalCustomDomains)
    .where(sql`lower(${admissionPortalCustomDomains.hostname}) = ${hostname}`)
    .limit(1)
  if (taken && taken.schoolId !== school.id) {
    throw new ApiError(409, "CONFLICT", "This domain is already assigned to another school.")
  }

  const token = randomUUID()
  const dnsHost = `_mmk-admissions-verify.${hostname}`
  const dnsValue = `mmk-verify=${token}`

  if (taken) {
    const [updated] = await db
      .update(admissionPortalCustomDomains)
      .set({
        verificationToken: token,
        dnsHost,
        dnsValue,
        dnsRecordType: "TXT",
        verificationStatus: "pending",
        sslStatus: "pending_manual",
        verifiedAt: null,
      })
      .where(and(eq(admissionPortalCustomDomains.schoolId, school.id), sql`lower(${admissionPortalCustomDomains.hostname}) = ${hostname}`))
      .returning()
    return updated!
  }

  const [created] = await db
    .insert(admissionPortalCustomDomains)
    .values({
      schoolId: school.id,
      hostname,
      verificationToken: token,
      dnsHost,
      dnsValue,
      dnsRecordType: "TXT",
      verificationStatus: "pending",
      sslStatus: "pending_manual",
    })
    .returning()
  return created!
}

export async function verifyCustomDomain(school: ResolvedSchool, domainId: string) {
  const db = getDb()
  const [domain] = await db
    .select()
    .from(admissionPortalCustomDomains)
    .where(and(eq(admissionPortalCustomDomains.id, domainId), eq(admissionPortalCustomDomains.schoolId, school.id)))
    .limit(1)
  if (!domain || !domain.dnsHost || !domain.dnsValue) {
    throw new ApiError(404, "NOT_FOUND", "Domain not found.")
  }

  let records: string[][] = []
  try {
    records = await resolveAdmissionDomainTxt(domain.dnsHost)
  } catch {
    throw new ApiError(
      400,
      "DOMAIN_VERIFICATION_FAILED",
      "DNS TXT record not found yet. Add the record shown in the builder and try again after propagation.",
    )
  }
  const flat = records.map((parts) => parts.join(""))
  if (!flat.some((value) => value.includes(domain.dnsValue!))) {
    throw new ApiError(
      400,
      "DOMAIN_VERIFICATION_FAILED",
      "The TXT record value does not match. Confirm host and value, then try again.",
    )
  }

  const [updated] = await db
    .update(admissionPortalCustomDomains)
    .set({
      verificationStatus: "verified",
      verifiedAt: new Date(),
    })
    .where(eq(admissionPortalCustomDomains.id, domain.id))
    .returning()

  return updated!
}

export async function setPrimaryDomain(school: ResolvedSchool, domainId: string) {
  const db = getDb()
  const [domain] = await db
    .select()
    .from(admissionPortalCustomDomains)
    .where(and(eq(admissionPortalCustomDomains.id, domainId), eq(admissionPortalCustomDomains.schoolId, school.id)))
    .limit(1)
  if (!domain?.verifiedAt) {
    throw new ApiError(409, "INVALID_STATE", "Only a verified domain can be set as primary.")
  }
  await db.update(admissionPortalCustomDomains).set({ isPrimary: false }).where(eq(admissionPortalCustomDomains.schoolId, school.id))
  const [updated] = await db
    .update(admissionPortalCustomDomains)
    .set({ isPrimary: true })
    .where(eq(admissionPortalCustomDomains.id, domainId))
    .returning()

  const site = await ensureSiteRow(school)
  await invalidateAdmissionPortalSiteCache(school.schoolCode, site.publicationVersion)

  return updated!
}

export async function removeCustomDomain(school: ResolvedSchool, domainId: string) {
  const db = getDb()
  const [deleted] = await db
    .delete(admissionPortalCustomDomains)
    .where(and(eq(admissionPortalCustomDomains.id, domainId), eq(admissionPortalCustomDomains.schoolId, school.id)))
    .returning()
  if (!deleted) {
    throw new ApiError(404, "NOT_FOUND", "Domain not found.")
  }
  return { ok: true }
}