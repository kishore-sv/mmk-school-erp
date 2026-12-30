import type { RequestHandler } from "express"

import { ApiError } from "../errors"
import {
  attachmentUploadCompleteSchema,
  attachmentUploadIntentSchema,
  composeSendSchema,
  createSenderSchema,
  draftUpsertSchema,
  paginationSchema,
  sentListQuerySchema,
  updateSenderSchema,
} from "./admin-email.schemas"
import * as attachments from "./attachments-upload.service"
import * as domains from "./domains.service"
import * as drafts from "./drafts.service"
import * as history from "./history.service"
import { assertEmailPermission, EMAIL_PERMISSIONS } from "./permissions"
import * as send from "./send.service"
import * as senders from "./senders.service"
import * as stats from "./stats.service"

function platformAdminOf(req: Parameters<RequestHandler>[0]) {
  if (!req.platformAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return req.platformAdmin
}

function routeParam(value: string | string[]): string {
  return Array.isArray(value) ? value[0]! : value
}

function auditMeta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent") ?? null,
  }
}

export const listDomains: RequestHandler = async (_req, res, next) => {
  try {
    const result = await domains.listEligibleDomains()
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export const listSenders: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.view)
    const includeInactive = req.query.includeInactive === "true"
    const rows = await senders.listSenders(includeInactive)
    res.status(200).json({ senders: rows })
  } catch (error) {
    next(error)
  }
}

export const createSender: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.manageSenders)
    const body = createSenderSchema.parse(req.body)
    const row = await senders.createSender(admin.id, body, auditMeta(req))
    res.status(201).json({ sender: row })
  } catch (error) {
    next(error)
  }
}

export const updateSender: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.manageSenders)
    const body = updateSenderSchema.parse(req.body)
    const row = await senders.updateSender(admin.id, routeParam(req.params.id!), body, auditMeta(req))
    res.status(200).json({ sender: row })
  } catch (error) {
    next(error)
  }
}

export const setDefaultSender: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.manageSenders)
    const row = await senders.setDefaultSender(admin.id, routeParam(req.params.id!), auditMeta(req))
    res.status(200).json({ sender: row })
  } catch (error) {
    next(error)
  }
}

export const activateSender: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.manageSenders)
    const row = await senders.setSenderActive(admin.id, routeParam(req.params.id!), true, auditMeta(req))
    res.status(200).json({ sender: row })
  } catch (error) {
    next(error)
  }
}

export const deactivateSender: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.manageSenders)
    const row = await senders.setSenderActive(admin.id, routeParam(req.params.id!), false, auditMeta(req))
    res.status(200).json({ sender: row })
  } catch (error) {
    next(error)
  }
}

export const getStats: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.viewHistory)
    const data = await stats.getEmailCentreStats()
    res.status(200).json({ stats: data })
  } catch (error) {
    next(error)
  }
}

export const listSent: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.viewHistory)
    const query = sentListQuerySchema.parse(req.query)
    const data = await history.listSentEmails(query)
    res.status(200).json(data)
  } catch (error) {
    next(error)
  }
}

export const getSentDetail: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.viewHistory)
    const email = await history.getSentEmailDetail(routeParam(req.params.id!))
    res.status(200).json({ email })
  } catch (error) {
    next(error)
  }
}

export const sendEmail: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.send)
    const body = composeSendSchema.parse(req.body)
    const idempotencyKey = req.header("idempotency-key")?.trim()
    if (!idempotencyKey || idempotencyKey.length < 8) {
      throw new ApiError(400, "VALIDATION_ERROR", "Idempotency-Key header is required.")
    }
    const result = await send.sendComposedEmail(admin.id, body, idempotencyKey, auditMeta(req))
    res.status(202).json(result)
  } catch (error) {
    next(error)
  }
}

export const listDrafts: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.compose)
    const query = paginationSchema.parse(req.query)
    const data = await drafts.listDrafts(admin.id, query)
    res.status(200).json(data)
  } catch (error) {
    next(error)
  }
}

export const getDraft: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.compose)
    const draft = await drafts.getDraft(admin.id, routeParam(req.params.id!))
    res.status(200).json({ draft })
  } catch (error) {
    next(error)
  }
}

export const createDraft: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.compose)
    const body = draftUpsertSchema.parse(req.body)
    const draft = await drafts.createDraft(admin.id, body, auditMeta(req))
    res.status(201).json({ draft })
  } catch (error) {
    next(error)
  }
}

export const updateDraft: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.compose)
    const body = draftUpsertSchema.parse(req.body)
    const draft = await drafts.updateDraft(admin.id, routeParam(req.params.id!), body, auditMeta(req))
    res.status(200).json({ draft })
  } catch (error) {
    next(error)
  }
}

export const deleteDraft: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.compose)
    await drafts.deleteDraft(admin.id, routeParam(req.params.id!))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export const initiateAttachmentUpload: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.compose)
    const body = attachmentUploadIntentSchema.parse(req.body)
    const result = await attachments.initiateAdminEmailAttachmentUpload(admin.id, body)
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}

export const completeAttachmentUpload: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.compose)
    const body = attachmentUploadCompleteSchema.parse(req.body)
    const result = await attachments.completeAdminEmailAttachmentUpload(admin.id, body)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export const downloadAttachment: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    assertEmailPermission(admin.id, EMAIL_PERMISSIONS.viewHistory)
    const result = await attachments.createPresignedDownloadForUpload(
      routeParam(req.params.uploadId!),
      admin.id,
    )
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}