import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { presignedEnquiryMessageAttachmentDownload } from "./admission-enquiry-uploads.service"
import * as enquiries from "./admission-enquiries.service"
import {
  adminFollowUpSchema,
  adminInternalNoteSchema,
  adminReplySchema,
  adminStatusSchema,
  enquiryListQuerySchema,
} from "./admission-enquiries.schemas"

function requireAdmin(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return { school: req.school, adminId: req.schoolAdmin.id }
}

export const listEnquiries: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const query = enquiryListQuerySchema.parse(req.query)
    res.status(200).json(await enquiries.listAdminEnquiries(school, query))
  } catch (error) {
    next(error)
  }
}

export const getEnquiry: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    res.status(200).json(await enquiries.getAdminEnquiryDetail(school, id))
  } catch (error) {
    next(error)
  }
}

export const replyToEnquiry: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = adminReplySchema.parse(req.body ?? {})
    res.status(200).json(await enquiries.adminReplyToParentEnquiry(school, adminId, id, body))
  } catch (error) {
    next(error)
  }
}

export const updateEnquiryStatus: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = adminStatusSchema.parse(req.body ?? {})
    res.status(200).json(await enquiries.adminUpdateEnquiryStatus(school, adminId, id, body))
  } catch (error) {
    next(error)
  }
}

export const addInternalNote: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = adminInternalNoteSchema.parse(req.body ?? {})
    res.status(200).json(await enquiries.adminAddInternalNote(school, adminId, id, body))
  } catch (error) {
    next(error)
  }
}

export const recordPublicFollowUp: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = adminFollowUpSchema.parse(req.body ?? {})
    res.status(200).json(await enquiries.adminRecordPublicFollowUp(school, adminId, id, body))
  } catch (error) {
    next(error)
  }
}

export const downloadMessageAttachment: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const enquiryId = String(req.params.id ?? "")
    const messageId = String(req.params.messageId ?? "")
    res.status(200).json(await presignedEnquiryMessageAttachmentDownload(school, enquiryId, messageId))
  } catch (error) {
    next(error)
  }
}