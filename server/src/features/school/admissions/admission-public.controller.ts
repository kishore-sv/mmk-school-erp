import { randomUUID } from "node:crypto"
import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import {
  completeEnquiryAttachmentUpload,
  initiateEnquiryAttachmentUpload,
} from "./admission-enquiry-uploads.service"
import { createPublicContactEnquiry } from "./admission-enquiries.service"
import {
  enquiryUploadCompleteSchema,
  enquiryUploadIntentSchema,
  publicContactSubmitSchema,
} from "./admission-enquiries.schemas"
import { getAdmissionPortalContext, getPublishedAdmissionWebsite } from "./admission-public.service"

export const publishedWebsite: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json(await getPublishedAdmissionWebsite(req.school))
  } catch (error) {
    next(error)
  }
}

export const portalContext: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json(await getAdmissionPortalContext(req.school))
  } catch (error) {
    next(error)
  }
}

export const publicContactUploadIntent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = enquiryUploadIntentSchema.parse(req.body ?? {})
    const actorId = randomUUID()
    res.status(200).json({
      ...(await initiateEnquiryAttachmentUpload(req.school, actorId, "public", body)),
      sessionUploadActorId: actorId,
    })
  } catch (error) {
    next(error)
  }
}

export const publicContactUploadComplete: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = enquiryUploadCompleteSchema.parse(req.body ?? {})
    res.status(200).json(await completeEnquiryAttachmentUpload(req.school, body.sessionUploadActorId, body))
  } catch (error) {
    next(error)
  }
}

export const submitPublicContact: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = publicContactSubmitSchema.parse(req.body ?? {})
    if (body.attachmentUploadId && !body.sessionUploadActorId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Upload session is required when attaching a file.")
    }
    const actorId = body.sessionUploadActorId ?? randomUUID()
    res.status(201).json(await createPublicContactEnquiry(req.school, req.ip ?? "unknown", body, actorId))
  } catch (error) {
    next(error)
  }
}