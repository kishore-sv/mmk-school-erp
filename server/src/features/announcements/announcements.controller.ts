import type { RequestHandler } from "express"
import { z } from "zod"

import { ApiError } from "../platform/errors"
import { recipientKindForPrincipal } from "../realtime/recipient"
import type { RecipientKind } from "../realtime/recipient"
import {
  attachCompletedUpload,
  completeAnnouncementAttachmentUpload,
  createAttachmentUploadIntent,
  presignedDownloadForRecipient,
  removeAttachment,
} from "./announcement-attachments.service"
import {
  attachUploadSchema,
  attachmentIntentSchema,
  createPlatformAnnouncementSchema,
  createSchoolAnnouncementSchema,
  scheduleAnnouncementSchema,
  updateAnnouncementSchema,
} from "./announcement-schemas"
import * as footer from "./announcement-footer.service"
import { footerImageIntentSchema, updateAnnouncementFooterSchema } from "./announcement-footer-schemas"
import * as inbox from "./announcement-inbox.service"
import * as management from "./announcement-management.service"
import * as publish from "./announcement-publish.service"

function auditFromReq(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : null,
    correlationId: typeof req.headers["x-correlation-id"] === "string" ? req.headers["x-correlation-id"] : null,
  }
}

function schoolActor(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return { schoolId: req.school.id, tenantId: req.school.tenantId, adminId: req.schoolAdmin.id }
}

function schoolAttachmentActor(req: Parameters<RequestHandler>[0]) {
  const actor = schoolActor(req)
  return {
    kind: "school_admin" as const,
    id: actor.adminId,
    schoolId: actor.schoolId,
    tenantId: actor.tenantId,
  }
}

function platformActor(req: Parameters<RequestHandler>[0]) {
  if (!req.platformAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return req.platformAdmin.id
}

function tenantRecipient(req: Parameters<RequestHandler>[0]): {
  kind: RecipientKind
  recipientId: string
  schoolId: string
  tenantId: string
} {
  if (!req.school) {
    throw new ApiError(404, "NOT_FOUND", "Not found.")
  }
  if (req.schoolAdmin) {
    return {
      kind: "school_admin",
      recipientId: req.schoolAdmin.id,
      schoolId: req.school.id,
      tenantId: req.school.tenantId,
    }
  }
  if (req.portalUser && req.portalClaims) {
    const kind = recipientKindForPrincipal({
      app: "portal",
      userId: req.portalClaims.sub,
      sessionId: req.portalClaims.sid,
      schoolId: req.school.id,
      tenantId: req.school.tenantId,
      portalRole: req.portalClaims.rol,
      portalEntityId: req.portalClaims.eid,
    })
    if (!kind || kind === "platform_admin" || kind === "school_admin") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access.")
    }
    return {
      kind,
      recipientId: req.portalClaims.sub,
      schoolId: req.school.id,
      tenantId: req.school.tenantId,
    }
  }
  throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
}

export const createSchoolAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const input = createSchoolAnnouncementSchema.parse(req.body)
    await management.validateClassSectionsForSchool(schoolActor(req).schoolId, input.targeting.classSections)
    const item = await management.createSchoolDraft(
      schoolActor(req).schoolId,
      schoolActor(req).tenantId,
      schoolActor(req).adminId,
      input,
      auditFromReq(req),
    )
    res.status(201).json({ item })
  } catch (error) {
    next(error)
  }
}

export const createPlatformAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const input = createPlatformAnnouncementSchema.parse({
      ...req.body,
      schoolMode: req.body.schoolMode,
      schoolIds: req.body.schoolIds,
    })
    const item = await management.createPlatformDraft(platformActor(req), input, auditFromReq(req))
    res.status(201).json({ item })
  } catch (error) {
    next(error)
  }
}

export const updateSchoolAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const input = updateAnnouncementSchema.parse(req.body)
    if (input.targeting?.classSections) {
      await management.validateClassSectionsForSchool(schoolActor(req).schoolId, input.targeting.classSections)
    }
    const item = await management.updateSchoolDraft(
      schoolActor(req).schoolId,
      req.params.id!,
      schoolActor(req).adminId,
      input,
      auditFromReq(req),
    )
    res.json({ item })
  } catch (error) {
    next(error)
  }
}

export const updatePlatformAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const input = updateAnnouncementSchema.extend({
      schoolMode: z.enum(["all_active", "selected"]).optional(),
      schoolIds: z.array(z.string().uuid()).optional(),
    }).parse(req.body)
    const item = await management.updatePlatformDraft(req.params.id!, platformActor(req), input, auditFromReq(req))
    res.json({ item })
  } catch (error) {
    next(error)
  }
}

export const previewSchoolRecipientsHandler: RequestHandler = async (req, res, next) => {
  try {
    const row = await management.getManagementAnnouncement("school", req.params.id!, schoolActor(req).schoolId)
    const count = await management.previewRecipients({
      scope: "school",
      schoolId: schoolActor(req).schoolId,
      targeting: row.targeting,
    })
    res.json({ count })
  } catch (error) {
    next(error)
  }
}

export const previewPlatformRecipientsHandler: RequestHandler = async (req, res, next) => {
  try {
    const row = await management.getManagementAnnouncement("platform", req.params.id!)
    const count = await management.previewRecipients({
      scope: "platform",
      targeting: row.targeting,
    })
    res.json({ count })
  } catch (error) {
    next(error)
  }
}

export const publishSchoolAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = schoolActor(req)
    const result = await publish.publishAnnouncement(
      req.params.id!,
      { scope: "school", ...actor },
      auditFromReq(req),
    )
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const publishPlatformAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const result = await publish.publishAnnouncement(
      req.params.id!,
      { scope: "platform", platformAdminId: platformActor(req) },
      auditFromReq(req),
    )
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const scheduleSchoolAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const { scheduledPublishAt } = scheduleAnnouncementSchema.parse(req.body)
    const item = await management.scheduleSchoolAnnouncement(
      schoolActor(req).schoolId,
      req.params.id!,
      schoolActor(req).adminId,
      new Date(scheduledPublishAt),
      auditFromReq(req),
    )
    res.json({ item })
  } catch (error) {
    next(error)
  }
}

export const schedulePlatformAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const { scheduledPublishAt } = scheduleAnnouncementSchema.parse(req.body)
    const item = await management.schedulePlatformAnnouncement(
      req.params.id!,
      platformActor(req),
      new Date(scheduledPublishAt),
      auditFromReq(req),
    )
    res.json({ item })
  } catch (error) {
    next(error)
  }
}

export const archiveSchoolAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = schoolActor(req)
    const item = await publish.archiveAnnouncement(req.params.id!, { scope: "school", ...actor }, auditFromReq(req))
    res.json({ item })
  } catch (error) {
    next(error)
  }
}

export const archivePlatformAnnouncementHandler: RequestHandler = async (req, res, next) => {
  try {
    const item = await publish.archiveAnnouncement(
      req.params.id!,
      { scope: "platform", platformAdminId: platformActor(req) },
      auditFromReq(req),
    )
    res.json({ item })
  } catch (error) {
    next(error)
  }
}

export const listSchoolManagementHandler: RequestHandler = async (req, res, next) => {
  try {
    const items = await management.listSchoolManagement(schoolActor(req).schoolId)
    res.json({ items })
  } catch (error) {
    next(error)
  }
}

export const listPlatformManagementHandler: RequestHandler = async (req, res, next) => {
  try {
    const items = await management.listPlatformManagement()
    res.json({ items })
  } catch (error) {
    next(error)
  }
}

export const getSchoolManagementHandler: RequestHandler = async (req, res, next) => {
  try {
    const item = await management.getManagementAnnouncement("school", req.params.id!, schoolActor(req).schoolId)
    res.json({ item })
  } catch (error) {
    next(error)
  }
}

export const getPlatformManagementHandler: RequestHandler = async (req, res, next) => {
  try {
    const item = await management.getManagementAnnouncement("platform", req.params.id!)
    res.json({ item })
  } catch (error) {
    next(error)
  }
}

export const listInboxHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = tenantRecipient(req)
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : null
    const result = await inbox.listInbox({ ...scope, cursor })
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const inboxUnreadCountHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = tenantRecipient(req)
    const count = await inbox.inboxUnreadCount(scope.kind, scope.recipientId, scope.schoolId)
    res.json({ count })
  } catch (error) {
    next(error)
  }
}

export const getInboxItemHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = tenantRecipient(req)
    const item = await inbox.getInboxItem(req.params.inboxId!, scope.kind, scope.recipientId, scope.schoolId)
    res.json({ item })
  } catch (error) {
    next(error)
  }
}

export const markInboxReadHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = tenantRecipient(req)
    const row = await inbox.markInboxRead(
      req.params.inboxId!,
      scope.kind,
      scope.recipientId,
      scope.schoolId,
      scope.tenantId,
    )
    if (!row) {
      throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
    }
    res.json({ readAt: row.readAt?.toISOString() ?? null })
  } catch (error) {
    next(error)
  }
}

export const markAllInboxReadHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = tenantRecipient(req)
    const result = await inbox.markAllInboxRead(scope.kind, scope.recipientId, scope.schoolId, scope.tenantId)
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const attachmentIntentHandler: RequestHandler = async (req, res, next) => {
  try {
    const intent = await createAttachmentUploadIntent(
      req.params.id!,
      schoolAttachmentActor(req),
      attachmentIntentSchema.parse(req.body),
    )
    res.status(201).json(intent)
  } catch (error) {
    next(error)
  }
}

export const platformAttachmentIntentHandler: RequestHandler = async (req, res, next) => {
  try {
    const intent = await createAttachmentUploadIntent(
      req.params.id!,
      { kind: "platform_admin", id: platformActor(req) },
      attachmentIntentSchema.parse(req.body),
    )
    res.status(201).json(intent)
  } catch (error) {
    next(error)
  }
}

export const attachSchoolUploadHandler: RequestHandler = async (req, res, next) => {
  try {
    const { uploadId, displayName } = attachUploadSchema.parse(req.body)
    const item = await attachCompletedUpload(
      req.params.id!,
      schoolAttachmentActor(req),
      uploadId,
      displayName,
      auditFromReq(req),
    )
    res.status(201).json({ item })
  } catch (error) {
    next(error)
  }
}

export const attachPlatformUploadHandler: RequestHandler = async (req, res, next) => {
  try {
    const { uploadId, displayName } = attachUploadSchema.parse(req.body)
    const item = await attachCompletedUpload(
      req.params.id!,
      { kind: "platform_admin", id: platformActor(req) },
      uploadId,
      displayName,
      auditFromReq(req),
    )
    res.status(201).json({ item })
  } catch (error) {
    next(error)
  }
}

export const completeSchoolAttachmentUploadHandler: RequestHandler = async (req, res, next) => {
  try {
    const result = await completeAnnouncementAttachmentUpload(
      req.params.id!,
      req.params.uploadId!,
      schoolAttachmentActor(req),
    )
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const completePlatformAttachmentUploadHandler: RequestHandler = async (req, res, next) => {
  try {
    const result = await completeAnnouncementAttachmentUpload(req.params.id!, req.params.uploadId!, {
      kind: "platform_admin",
      id: platformActor(req),
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const removePlatformAttachmentHandler: RequestHandler = async (req, res, next) => {
  try {
    const item = await removeAttachment(
      req.params.id!,
      req.params.attachmentId!,
      { kind: "platform_admin", id: platformActor(req) },
      auditFromReq(req),
    )
    res.json(item)
  } catch (error) {
    next(error)
  }
}

export const removeSchoolAttachmentHandler: RequestHandler = async (req, res, next) => {
  try {
    const result = await removeAttachment(
      req.params.id!,
      req.params.attachmentId!,
      schoolAttachmentActor(req),
      auditFromReq(req),
    )
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const downloadAttachmentHandler: RequestHandler = async (req, res, next) => {
  try {
    const scope = tenantRecipient(req)
    const result = await presignedDownloadForRecipient(
      req.params.attachmentId!,
      scope.kind,
      scope.recipientId,
      scope.schoolId,
    )
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const getPlatformFooterSettingsHandler: RequestHandler = async (_req, res, next) => {
  try {
    res.json({ settings: await footer.getPlatformFooterSettings() })
  } catch (error) {
    next(error)
  }
}

export const updatePlatformFooterSettingsHandler: RequestHandler = async (req, res, next) => {
  try {
    const input = updateAnnouncementFooterSchema.parse(req.body)
    const settings = await footer.updatePlatformFooterSettings(platformActor(req), input, auditFromReq(req))
    res.json({ settings })
  } catch (error) {
    next(error)
  }
}

export const platformFooterImageIntentHandler: RequestHandler = async (req, res, next) => {
  try {
    const input = footerImageIntentSchema.parse(req.body)
    const result = await footer.createPlatformFooterImageIntent(platformActor(req), input)
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}

export const completePlatformFooterImageUploadHandler: RequestHandler = async (req, res, next) => {
  try {
    const result = await footer.completePlatformFooterImageUpload(platformActor(req), req.params.uploadId!)
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const getSchoolFooterSettingsHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = schoolActor(req)
    res.json({ settings: await footer.getSchoolFooterSettings(actor.schoolId, actor.tenantId) })
  } catch (error) {
    next(error)
  }
}

export const updateSchoolFooterSettingsHandler: RequestHandler = async (req, res, next) => {
  try {
    const input = updateAnnouncementFooterSchema.parse(req.body)
    const actor = schoolActor(req)
    const settings = await footer.updateSchoolFooterSettings(
      actor.schoolId,
      actor.tenantId,
      actor.adminId,
      input,
      auditFromReq(req),
    )
    res.json({ settings })
  } catch (error) {
    next(error)
  }
}

export const schoolFooterImageIntentHandler: RequestHandler = async (req, res, next) => {
  try {
    const input = footerImageIntentSchema.parse(req.body)
    const actor = schoolActor(req)
    const result = await footer.createSchoolFooterImageIntent(
      actor.schoolId,
      actor.tenantId,
      actor.adminId,
      input,
    )
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}

export const completeSchoolFooterImageUploadHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = schoolActor(req)
    const result = await footer.completeSchoolFooterImageUpload(actor.schoolId, actor.adminId, req.params.uploadId!)
    res.json(result)
  } catch (error) {
    next(error)
  }
}