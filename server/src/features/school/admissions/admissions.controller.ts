import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import * as documents from "./admission-documents.service"
import * as enrollment from "./admission-enrollment.service"
import * as applications from "./admission-applications.service"
import {
  acceptApplicationSchema,
  addAdminNoteSchema,
  applicationListQuerySchema,
  documentVerificationSchema,
  rejectApplicationSchema,
  reopenApplicationSchema,
  requestCorrectionsSchema,
  startReviewSchema,
} from "./admissions.schemas"
import {
  enrollFromApplicationSchema,
  enrollmentActivityQuerySchema,
  sectionPlacementQuerySchema,
} from "./admission-enrollment.schemas"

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

export const listApplications: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const query = applicationListQuerySchema.parse(req.query)
    res.status(200).json(await applications.listApplications(school, query))
  } catch (error) {
    next(error)
  }
}

export const getApplication: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    res.status(200).json(await applications.getApplicationDetail(school, id))
  } catch (error) {
    next(error)
  }
}

export const startReview: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = startReviewSchema.parse(req.body ?? {})
    res.status(200).json(await applications.startReview(school, adminId, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const acceptApplication: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = acceptApplicationSchema.parse(req.body ?? {})
    res.status(200).json(await applications.acceptApplication(school, adminId, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const rejectApplication: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = rejectApplicationSchema.parse(req.body ?? {})
    res.status(200).json(await applications.rejectApplication(school, adminId, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const reopenApplication: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = reopenApplicationSchema.parse(req.body ?? {})
    res.status(200).json(await applications.reopenApplication(school, adminId, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const requestCorrections: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = requestCorrectionsSchema.parse(req.body ?? {})
    res.status(200).json(await applications.requestCorrections(school, adminId, id, body, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const addNote: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const id = String(req.params.id ?? "")
    const body = addAdminNoteSchema.parse(req.body ?? {})
    res.status(200).json(await applications.addAdminNote(school, adminId, id, body))
  } catch (error) {
    next(error)
  }
}

export const downloadDocument: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const applicationId = String(req.params.id ?? "")
    const documentId = String(req.params.documentId ?? "")
    res.status(200).json(await documents.presignedApplicationDocumentDownload(school, applicationId, documentId))
  } catch (error) {
    next(error)
  }
}

export const verifyDocument: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const applicationId = String(req.params.id ?? "")
    const documentId = String(req.params.documentId ?? "")
    const body = documentVerificationSchema.parse(req.body ?? {})
    res.status(200).json(
      await documents.updateDocumentVerification(school, applicationId, documentId, body.status),
    )
  } catch (error) {
    next(error)
  }
}

export const listPendingEnrollment: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const query = applicationListQuerySchema.parse(req.query)
    res.status(200).json(await applications.listApplications(school, { ...query, status: ["accepted"] }))
  } catch (error) {
    next(error)
  }
}

export const listEnrolledFromAdmissions: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const query = applicationListQuerySchema.parse(req.query)
    res.status(200).json(
      await enrollment.listEnrolledApplications(school, {
        page: query.page,
        pageSize: query.pageSize,
        q: query.q,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export const listEnrollmentActivity: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const query = enrollmentActivityQuerySchema.parse(req.query)
    res.status(200).json(await enrollment.listEnrollmentActivity(school, query))
  } catch (error) {
    next(error)
  }
}

export const getEnrollmentSectionPlacement: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireAdmin(req)
    const query = sectionPlacementQuerySchema.parse(req.query)
    res.status(200).json(await enrollment.getSectionPlacementInfo(school, query))
  } catch (error) {
    next(error)
  }
}

export const enrollApplication: RequestHandler = async (req, res, next) => {
  try {
    const { school, adminId } = requireAdmin(req)
    const applicationId = String(req.params.applicationId ?? "")
    const body = enrollFromApplicationSchema.parse(req.body ?? {})
    res
      .status(201)
      .json(await enrollment.enrollFromApplication(school, adminId, applicationId, body, meta(req)))
  } catch (error) {
    next(error)
  }
}