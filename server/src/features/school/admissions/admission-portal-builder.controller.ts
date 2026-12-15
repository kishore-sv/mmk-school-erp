import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import {
  abortPortalAssetUpload,
  completePortalAssetUpload,
  initiatePortalAssetUpload,
  portalAssetIntentBodySchema,
  portalMediaPatchSchema,
} from "./admission-portal-asset.service"
import {
  addCustomDomain,
  getPortalBuilderPreview,
  getPortalBuilderState,
  patchPortalBuilderDraft,
  publishPortalBuilder,
  removeCustomDomain,
  setPrimaryDomain,
  upsertAdmissionCycle,
  verifyCustomDomain,
} from "./admission-portal-builder.service"
import {
  archiveAnnouncement,
  archiveFacility,
  archivePortalMedia,
  archiveTestimonial,
  announcementBodySchema,
  announcementPatchSchema,
  createAnnouncement,
  createFacility,
  createTestimonial,
  facilityBodySchema,
  facilityPatchSchema,
  listAnnouncements,
  listFacilities,
  listPortalMedia,
  listTestimonials,
  patchAnnouncement,
  patchFacility,
  patchPortalMedia,
  patchTestimonial,
  testimonialBodySchema,
  testimonialPatchSchema,
} from "./admission-portal-website-content.service"
import { admissionCycleBodySchema, customDomainBodySchema, patchDraftSchema } from "./admission-portal-builder.schemas"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

function requireAdmin(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return { school: req.school, adminId: req.schoolAdmin.id }
}

export const getState: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(await getPortalBuilderState(school))
  } catch (error) {
    next(error)
  }
}

export const patchDraft: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const body = patchDraftSchema.parse(req.body ?? {})
    res.status(200).json(await patchPortalBuilderDraft(school, body))
  } catch (error) {
    next(error)
  }
}

export const publish: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    res.status(200).json(await publishPortalBuilder(school, adminId, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const upsertCycle: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const body = admissionCycleBodySchema.parse(req.body ?? {})
    res.status(200).json(await upsertAdmissionCycle(school, body))
  } catch (error) {
    next(error)
  }
}

export const createDomain: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const body = customDomainBodySchema.parse(req.body ?? {})
    res.status(201).json(await addCustomDomain(school, body))
  } catch (error) {
    next(error)
  }
}

export const verifyDomain: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    res.status(200).json(await verifyCustomDomain(school, id))
  } catch (error) {
    next(error)
  }
}

export const makeDomainPrimary: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    res.status(200).json(await setPrimaryDomain(school, id))
  } catch (error) {
    next(error)
  }
}

export const deleteDomain: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    res.status(200).json(await removeCustomDomain(school, id))
  } catch (error) {
    next(error)
  }
}

export const previewDraft: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(await getPortalBuilderPreview(school))
  } catch (error) {
    next(error)
  }
}

export const listWebsiteMedia: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json({ media: await listPortalMedia(school) })
  } catch (error) {
    next(error)
  }
}

export const patchWebsiteMedia: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(await patchPortalMedia(school, String(req.params.id ?? ""), portalMediaPatchSchema.parse(req.body ?? {})))
  } catch (error) {
    next(error)
  }
}

export const archiveWebsiteMedia: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(await archivePortalMedia(school, String(req.params.id ?? "")))
  } catch (error) {
    next(error)
  }
}

export const mediaUploadIntent: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const body = portalAssetIntentBodySchema.parse(req.body ?? {})
    res.status(201).json(await initiatePortalAssetUpload(school.id, adminId, body))
  } catch (error) {
    next(error)
  }
}

export const mediaUploadComplete: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const uploadId = String(req.params.uploadId ?? "")
    const body = req.body as { category?: string; caption?: string; altText?: string; mediaKind?: "image" | "video" }
    res.status(200).json(
      await completePortalAssetUpload(school.id, uploadId, adminId, body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const mediaUploadAbort: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    await abortPortalAssetUpload(school.id, String(req.params.uploadId ?? ""))
    res.status(200).json({ ok: true })
  } catch (error) {
    next(error)
  }
}

export const listWebsiteFacilities: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json({ facilities: await listFacilities(school) })
  } catch (error) {
    next(error)
  }
}

export const createWebsiteFacility: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(201).json(await createFacility(school, facilityBodySchema.parse(req.body ?? {})))
  } catch (error) {
    next(error)
  }
}

export const patchWebsiteFacility: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(await patchFacility(school, String(req.params.id ?? ""), facilityPatchSchema.parse(req.body ?? {})))
  } catch (error) {
    next(error)
  }
}

export const archiveWebsiteFacility: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(await archiveFacility(school, String(req.params.id ?? "")))
  } catch (error) {
    next(error)
  }
}

export const listWebsiteAnnouncements: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json({ announcements: await listAnnouncements(school) })
  } catch (error) {
    next(error)
  }
}

export const createWebsiteAnnouncement: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(201).json(await createAnnouncement(school, announcementBodySchema.parse(req.body ?? {})))
  } catch (error) {
    next(error)
  }
}

export const patchWebsiteAnnouncement: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(
      await patchAnnouncement(school, String(req.params.id ?? ""), announcementPatchSchema.parse(req.body ?? {})),
    )
  } catch (error) {
    next(error)
  }
}

export const archiveWebsiteAnnouncement: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(await archiveAnnouncement(school, String(req.params.id ?? "")))
  } catch (error) {
    next(error)
  }
}

export const listWebsiteTestimonials: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json({ testimonials: await listTestimonials(school) })
  } catch (error) {
    next(error)
  }
}

export const createWebsiteTestimonial: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(201).json(await createTestimonial(school, testimonialBodySchema.parse(req.body ?? {})))
  } catch (error) {
    next(error)
  }
}

export const patchWebsiteTestimonial: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(
      await patchTestimonial(school, String(req.params.id ?? ""), testimonialPatchSchema.parse(req.body ?? {})),
    )
  } catch (error) {
    next(error)
  }
}

export const archiveWebsiteTestimonial: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    res.status(200).json(await archiveTestimonial(school, String(req.params.id ?? "")))
  } catch (error) {
    next(error)
  }
}