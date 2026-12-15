import type { RequestHandler } from "express"
import { z } from "zod"

import { ApiError } from "../../platform/errors"
import { sendApplicantSignupOtp } from "./admission-applicant-otp"
import * as applicantPortal from "./admission-applicant-portal.service"
import * as applicantDocuments from "./admission-applicant-documents.service"
import * as applicant from "./admission-applicant.service"
import {
  confirmRazorpayApplicationPayment,
  handleAdmissionPaytmCallback,
  initiateApplicationPayment,
} from "./admission-application-payment.service"
import {
  completeEnquiryAttachmentUpload,
  initiateEnquiryAttachmentUpload,
  presignedEnquiryMessageAttachmentDownload,
} from "./admission-enquiry-uploads.service"
import { enquiryUploadCompleteSchema, enquiryUploadIntentSchema } from "./admission-enquiries.schemas"
import * as enquiries from "./admission-enquiries.service"
import {
  applicantApplicationBodySchema,
  applicantCorrectionPatchSchema,
  applicantLoginSchema,
  applicantRegisterSchema,
  applicantSignupOtpSchema,
} from "./admissions.schemas"

const paymentInitSchema = z.object({
  idempotencyKey: z.string().trim().max(120).optional(),
})

const razorpayPaymentConfirmSchema = z.object({
  paymentId: z.string().uuid(),
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
})

const enquiryCreateSchema = z.object({
  contactName: z.string().trim().min(1).max(120),
  contactEmail: z.string().trim().email().max(320),
  contactPhone: z.string().trim().max(32).optional(),
  subject: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(5000),
  attachmentUploadId: z.string().uuid().optional(),
  applicationId: z.string().uuid().optional(),
})

const enquiryReplySchema = z.object({
  message: z.string().trim().min(1).max(5000),
  attachmentUploadId: z.string().uuid().optional(),
})

function paymentCallbackBase(req: Parameters<RequestHandler>[0]): string {
  const proto = req.header("x-forwarded-proto") ?? "http"
  const host = req.header("host") ?? "127.0.0.1:4000"
  return `${proto}://${host}`
}

export const requestSignupOtp: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = applicantSignupOtpSchema.parse(req.body ?? {})
    res.status(200).json(await sendApplicantSignupOtp(req.school, body.email, req.requestId))
  } catch (error) {
    next(error)
  }
}

export const register: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = applicantRegisterSchema.parse(req.body ?? {})
    const created = await applicant.registerApplicant(req.school, body)
    const session = await applicant.loginApplicant(req.school, { email: body.email, password: body.password })
    res.status(201).json({
      ...created,
      applicantAccountId: session.applicantAccountId,
      token: session.refreshToken,
    })
  } catch (error) {
    next(error)
  }
}

export const login: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = applicantLoginSchema.parse(req.body ?? {})
    const session = await applicant.loginApplicant(req.school, body)
    res.status(200).json({
      applicantAccountId: session.applicantAccountId,
      token: session.refreshToken,
    })
  } catch (error) {
    next(error)
  }
}

export const me: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json(await applicantPortal.getApplicantSessionProfile(req.school, req.admissionApplicantId))
  } catch (error) {
    next(error)
  }
}

export const listApplications: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json(await applicantPortal.listApplicantApplications(req.school, req.admissionApplicantId))
  } catch (error) {
    next(error)
  }
}

export const getApplication: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    res.status(200).json(await applicantPortal.getApplicantApplication(req.school, req.admissionApplicantId, id))
  } catch (error) {
    next(error)
  }
}

export const createApplication: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = applicantApplicationBodySchema.parse(req.body ?? {})
    res.status(201).json(await applicant.createApplicantApplication(req.school, req.admissionApplicantId, body))
  } catch (error) {
    next(error)
  }
}

export const updateApplication: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    const body = applicantApplicationBodySchema.parse(req.body ?? {})
    res.status(200).json(await applicantPortal.updateApplicantApplication(req.school, req.admissionApplicantId, id, body))
  } catch (error) {
    next(error)
  }
}

export const submitApplication: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    res.status(200).json(await applicant.submitApplicantApplication(req.school, req.admissionApplicantId, id))
  } catch (error) {
    next(error)
  }
}

export const resubmitCorrections: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    const body = applicantCorrectionPatchSchema.parse(req.body ?? {})
    res.status(200).json(await applicant.resubmitCorrections(req.school, req.admissionApplicantId, id, body))
  } catch (error) {
    next(error)
  }
}

export const documentUploadIntent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    const body = applicantDocuments.admissionDocumentIntentSchema.parse(req.body ?? {})
    res.status(200).json(
      await applicantDocuments.initiateAdmissionDocumentUpload(req.school, req.admissionApplicantId, id, body),
    )
  } catch (error) {
    next(error)
  }
}

export const documentUploadComplete: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    const body = z
      .object({
        uploadId: z.string().uuid(),
        documentKey: z.string().trim().min(1),
        label: z.string().trim().min(1),
      })
      .parse(req.body ?? {})
    res.status(200).json(
      await applicantDocuments.completeAdmissionDocumentUpload(req.school, req.admissionApplicantId, id, body),
    )
  } catch (error) {
    next(error)
  }
}

export const downloadDocument: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const applicationId = String(req.params.id ?? "")
    const documentId = String(req.params.documentId ?? "")
    res.status(200).json(
      await applicantPortal.downloadApplicantDocument(
        req.school,
        req.admissionApplicantId,
        applicationId,
        documentId,
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const listPayments: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json(await applicantPortal.listApplicantPayments(req.school, req.admissionApplicantId))
  } catch (error) {
    next(error)
  }
}

export const initiatePayment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    const body = paymentInitSchema.parse(req.body ?? {})
    res.status(200).json(
      await initiateApplicationPayment(
        req.school,
        req.admissionApplicantId,
        id,
        paymentCallbackBase(req),
        body.idempotencyKey,
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const confirmRazorpayPayment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = razorpayPaymentConfirmSchema.parse(req.body ?? {})
    res.status(200).json(
      await confirmRazorpayApplicationPayment(req.school, req.admissionApplicantId, body),
    )
  } catch (error) {
    next(error)
  }
}

export const paytmWebhook: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const params = (req.body ?? {}) as Record<string, string>
    await handleAdmissionPaytmCallback(req.school, params)
    res.status(200).json({ ok: true })
  } catch (error) {
    next(error)
  }
}

export const listEnquiries: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    res.status(200).json(await enquiries.listApplicantEnquiries(req.school, req.admissionApplicantId))
  } catch (error) {
    next(error)
  }
}

export const getEnquiry: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    res.status(200).json(await enquiries.getApplicantEnquiry(req.school, req.admissionApplicantId, id))
  } catch (error) {
    next(error)
  }
}

export const createEnquiry: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = enquiryCreateSchema.parse(req.body ?? {})
    res.status(201).json(await enquiries.createApplicantEnquiry(req.school, req.admissionApplicantId, body))
  } catch (error) {
    next(error)
  }
}

export const enquiryUploadIntent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = enquiryUploadIntentSchema.parse(req.body ?? {})
    res.status(200).json(
      await initiateEnquiryAttachmentUpload(req.school, req.admissionApplicantId, "applicant", body),
    )
  } catch (error) {
    next(error)
  }
}

export const enquiryUploadComplete: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const parsed = enquiryUploadCompleteSchema.parse({
      ...(req.body as object),
      sessionUploadActorId: req.admissionApplicantId,
    })
    res.status(200).json(await completeEnquiryAttachmentUpload(req.school, req.admissionApplicantId, parsed))
  } catch (error) {
    next(error)
  }
}

export const downloadEnquiryAttachment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const enquiryId = String(req.params.id ?? "")
    const messageId = String(req.params.messageId ?? "")
    res.status(200).json(
      await presignedEnquiryMessageAttachmentDownload(req.school, enquiryId, messageId, {
        allowApplicantId: req.admissionApplicantId,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export const replyEnquiry: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    const body = enquiryReplySchema.parse(req.body ?? {})
    res.status(200).json(
      await enquiries.replyApplicantEnquiry(
        req.school,
        req.admissionApplicantId,
        id,
        body.message,
        body.attachmentUploadId,
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const applicationPdf: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.admissionApplicantId) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = String(req.params.id ?? "")
    const detail = await applicantPortal.getApplicantApplication(req.school, req.admissionApplicantId, id)
    const lines = [
      req.school.name,
      `Application ${detail.applicationNumber}`,
      `Student: ${detail.studentName}`,
      `Status: ${detail.status}`,
      `Academic year: ${detail.academicYearName ?? detail.academicYearId}`,
      `Class: ${detail.gradeName ?? detail.gradeId}`,
      `Submitted: ${detail.submittedAt ?? "Not submitted"}`,
    ]
    res.setHeader("content-type", "application/pdf")
    res.setHeader("content-disposition", `attachment; filename="${detail.applicationNumber}.pdf"`)
    // Minimal PDF wrapper for download; admin PDF generation can replace this layout later.
    const text = lines.join("\\n")
    const pdf = `%PDF-1.4
1 0 obj<<>>endobj
2 0 obj<</Length ${text.length + 50}>>stream
BT /F1 12 Tf 50 750 Td (${text}) Tj ET
endstream
endobj
3 0 obj<</Type /Page /Parent 4 0 R /Contents 2 0 R>>endobj
4 0 obj<</Type /Pages /Kids [3 0 R] /Count 1>>endobj
5 0 obj<</Type /Catalog /Pages 4 0 R>>endobj
trailer<</Root 5 0 R>>
%%EOF`
    res.status(200).send(pdf)
  } catch (error) {
    next(error)
  }
}