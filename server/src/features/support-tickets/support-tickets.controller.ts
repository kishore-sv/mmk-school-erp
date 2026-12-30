import type { RequestHandler } from "express"

import { ApiError } from "../platform/errors"
import * as uploads from "./support-ticket-uploads.service"
import {
  createSupportTicketSchema,
  platformListTicketsQuerySchema,
  postTicketMessageSchema,
  schoolListTicketsQuerySchema,
  supportTicketUploadCompleteSchema,
  supportTicketUploadIntentSchema,
  updateTicketStatusSchema,
} from "./support-tickets.schemas"
import * as tickets from "./support-tickets.service"

function schoolOf(req: Parameters<RequestHandler>[0]) {
  if (!req.school) {
    throw new ApiError(404, "NOT_FOUND", "Not found.")
  }
  return req.school
}

function schoolAdminOf(req: Parameters<RequestHandler>[0]) {
  if (!req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return req.schoolAdmin
}

function platformAdminOf(req: Parameters<RequestHandler>[0]) {
  if (!req.platformAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return req.platformAdmin
}

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.get("user-agent") ?? null,
    correlationId: req.requestId ?? null,
  }
}

export const schoolUploadIntent: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const admin = schoolAdminOf(req)
    const body = supportTicketUploadIntentSchema.parse(req.body)
    res.status(200).json(await uploads.initiateSupportTicketUpload(school, admin.id, body))
  } catch (error) {
    next(error)
  }
}

export const schoolUploadComplete: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const admin = schoolAdminOf(req)
    const body = supportTicketUploadCompleteSchema.parse(req.body)
    res.status(200).json(await uploads.completeSupportTicketUpload(school, admin.id, body))
  } catch (error) {
    next(error)
  }
}

export const schoolCreateTicket: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const admin = schoolAdminOf(req)
    const body = createSupportTicketSchema.parse(req.body)
    res.status(201).json({ ticket: await tickets.createTicket(school, admin.id, body, meta(req)) })
  } catch (error) {
    next(error)
  }
}

export const schoolListTickets: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const query = schoolListTicketsQuerySchema.parse(req.query)
    res.status(200).json(await tickets.listTicketsForSchool(school.id, query))
  } catch (error) {
    next(error)
  }
}

export const schoolGetTicket: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const ticketId = String(req.params.id ?? "")
    res.status(200).json(await tickets.getTicketForSchool(school.id, ticketId))
  } catch (error) {
    next(error)
  }
}

export const schoolPostMessage: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const admin = schoolAdminOf(req)
    const ticketId = String(req.params.id ?? "")
    const body = postTicketMessageSchema.parse({ ...req.body, visibility: "public" })
    res.status(200).json(await tickets.postSchoolMessage(school.id, admin.id, ticketId, body))
  } catch (error) {
    next(error)
  }
}

export const schoolAttachmentDownload: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const ticketId = String(req.params.id ?? "")
    res.status(200).json(await tickets.presignedAttachmentDownload("school", ticketId, school.id))
  } catch (error) {
    next(error)
  }
}

export const platformListTickets: RequestHandler = async (req, res, next) => {
  try {
    const query = platformListTicketsQuerySchema.parse(req.query)
    res.status(200).json(await tickets.listTicketsForPlatform(query))
  } catch (error) {
    next(error)
  }
}

export const platformSchoolOptions: RequestHandler = async (_req, res, next) => {
  try {
    res.status(200).json({ schools: await tickets.listPlatformSchoolFilterOptions() })
  } catch (error) {
    next(error)
  }
}

export const platformGetTicket: RequestHandler = async (req, res, next) => {
  try {
    const ticketId = String(req.params.id ?? "")
    res.status(200).json(await tickets.getTicketForPlatform(ticketId))
  } catch (error) {
    next(error)
  }
}

export const platformUpdateStatus: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    const ticketId = String(req.params.id ?? "")
    const body = updateTicketStatusSchema.parse(req.body)
    res.status(200).json(await tickets.updateTicketStatusPlatform(admin.id, ticketId, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const platformPostMessage: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    const ticketId = String(req.params.id ?? "")
    const body = postTicketMessageSchema.parse(req.body)
    res.status(200).json(await tickets.postPlatformMessage(admin.id, ticketId, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const platformAttachmentDownload: RequestHandler = async (req, res, next) => {
  try {
    const ticketId = String(req.params.id ?? "")
    res.status(200).json(await tickets.presignedAttachmentDownload("platform", ticketId, null))
  } catch (error) {
    next(error)
  }
}