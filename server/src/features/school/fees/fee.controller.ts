import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import * as assignments from "./fee-assignments.service"
import * as collections from "./fee-collections.service"
import * as heads from "./fee-heads.service"
import * as receipts from "./fee-receipts.service"
import * as structures from "./fee-structures.service"
import * as summary from "./fee-summary.service"
import {
  feeAssignmentCreateSchema,
  feeAssignmentListQuerySchema,
  feeAssignmentPreviewSchema,
  feeConcessionCreateSchema,
  feeDuesQuerySchema,
  feePaymentListQuerySchema,
  feeHeadCreateSchema,
  feeHeadListQuerySchema,
  feeHeadUpdateSchema,
  feeOfflinePaymentSchema,
  feeScopeQuerySchema,
  feeStructureCopySchema,
  feeStructureCreateSchema,
  feeStructureUpdateSchema,
  feeSummaryQuerySchema,
  onlinePaymentCreateSchema,
  paytmProviderConfigSchema,
  providerActivateSchema,
  razorpayPaymentConfirmSchema,
  razorpayProviderConfigSchema,
} from "./fee.schemas"
import * as paymentProviders from "./payment-providers/payment-providers.service"
import * as onlinePayments from "./payment-providers/payments-online.service"
import { resolveFeePaymentCallbackBase } from "./payment-callback-base"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

function requireActor(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return { school: req.school, actorId: req.schoolAdmin.id }
}

function paramId(req: Parameters<RequestHandler>[0], name: string): string {
  const value = [req.params[name]].flat()[0]
  if (!value) {
    throw new ApiError(400, "VALIDATION_ERROR", "The resource id is required.")
  }
  return value
}

export const listFeeHeads: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await heads.listFeeHeads(school, feeHeadListQuerySchema.parse(req.query)))
  } catch (error) {
    next(error)
  }
}

export const getFeeHead: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await heads.getFeeHeadDetail(school, paramId(req, "headId")))
  } catch (error) {
    next(error)
  }
}

export const createFeeHead: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(201).json(await heads.createFeeHead(school, actorId, feeHeadCreateSchema.parse(req.body), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateFeeHead: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res
      .status(200)
      .json(
        await heads.updateFeeHead(school, actorId, paramId(req, "headId"), feeHeadUpdateSchema.parse(req.body), meta(req)),
      )
  } catch (error) {
    next(error)
  }
}

export const listFeeStructures: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    const query = feeScopeQuerySchema.parse(req.query)
    res.status(200).json(await structures.listFeeStructures(school, query.academicYearId, query.gradeId, query.sectionId))
  } catch (error) {
    next(error)
  }
}

export const getFeeStructure: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await structures.getFeeStructureDetail(school, paramId(req, "structureId")))
  } catch (error) {
    next(error)
  }
}

export const createFeeStructure: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res
      .status(201)
      .json(await structures.createFeeStructure(school, actorId, feeStructureCreateSchema.parse(req.body), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const updateFeeStructure: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res
      .status(200)
      .json(
        await structures.updateFeeStructure(
          school,
          actorId,
          paramId(req, "structureId"),
          feeStructureUpdateSchema.parse(req.body),
          meta(req),
        ),
      )
  } catch (error) {
    next(error)
  }
}

export const copyFeeStructures: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(200).json(await structures.copyFeeStructures(school, actorId, feeStructureCopySchema.parse(req.body), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const previewFeeAssignments: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await assignments.previewFeeAssignments(school, feeAssignmentPreviewSchema.parse(req.body)))
  } catch (error) {
    next(error)
  }
}

export const assignFees: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res.status(201).json(await assignments.assignFees(school, actorId, feeAssignmentCreateSchema.parse(req.body), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const listFeeAssignments: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await assignments.listStudentFeeAssignments(school, feeAssignmentListQuerySchema.parse(req.query)))
  } catch (error) {
    next(error)
  }
}

export const getFeeAssignment: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await assignments.getAssignmentDetail(school, paramId(req, "assignmentId")))
  } catch (error) {
    next(error)
  }
}

export const createFeeConcession: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res
      .status(201)
      .json(
        await assignments.createConcession(
          school,
          actorId,
          paramId(req, "assignmentId"),
          feeConcessionCreateSchema.parse(req.body),
          meta(req),
        ),
      )
  } catch (error) {
    next(error)
  }
}

export const listFeeDues: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await collections.listFeeDues(school, feeDuesQuerySchema.parse(req.query)))
  } catch (error) {
    next(error)
  }
}

export const listFeePayments: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await collections.listFeePayments(school, feePaymentListQuerySchema.parse(req.query)))
  } catch (error) {
    next(error)
  }
}

export const recordOfflinePayment: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res
      .status(201)
      .json(await collections.recordOfflinePayment(school, actorId, feeOfflinePaymentSchema.parse(req.body), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const getFeeSummary: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await summary.getFeeCollectionSummary(school, feeSummaryQuerySchema.parse(req.query)))
  } catch (error) {
    next(error)
  }
}

export const getFeeReceipt: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await receipts.getFeeReceipt(school, paramId(req, "receiptId")))
  } catch (error) {
    next(error)
  }
}

export const listPaymentProviders: RequestHandler = async (req, res, next) => {
  try {
    const { school } = requireActor(req)
    res.status(200).json(await paymentProviders.listPaymentProviders(school))
  } catch (error) {
    next(error)
  }
}

export const saveRazorpayConfig: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res
      .status(200)
      .json(
        await paymentProviders.saveRazorpayProviderConfig(
          school,
          actorId,
          razorpayProviderConfigSchema.parse(req.body),
          meta(req),
        ),
      )
  } catch (error) {
    next(error)
  }
}

export const savePaytmConfig: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res
      .status(200)
      .json(await paymentProviders.savePaytmProviderConfig(school, actorId, paytmProviderConfigSchema.parse(req.body), meta(req)))
  } catch (error) {
    next(error)
  }
}

export const activatePaymentProvider: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const provider = paramId(req, "provider") as "paytm" | "phonepe" | "cashfree" | "razorpay"
    const body = providerActivateSchema.parse(req.body)
    res.status(200).json(await paymentProviders.activatePaymentProvider(school, provider, body.active, actorId, meta(req)))
  } catch (error) {
    next(error)
  }
}

export const verifyPaymentProvider: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    const provider = paramId(req, "provider") as "paytm" | "phonepe" | "cashfree" | "razorpay"
    res.status(200).json(await paymentProviders.verifyPaymentProvider(school, provider, actorId))
  } catch (error) {
    next(error)
  }
}

export const createOnlinePayment: RequestHandler = async (req, res, next) => {
  try {
    const { school, actorId } = requireActor(req)
    res
      .status(201)
      .json(
        await onlinePayments.createOnlinePaymentOrder(
          school,
          actorId,
          onlinePaymentCreateSchema.parse(req.body),
          resolveFeePaymentCallbackBase(req),
        ),
      )
  } catch (error) {
    next(error)
  }
}

export const confirmRazorpayPayment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "School tenant was not resolved.")
    }
    const body = razorpayPaymentConfirmSchema.parse(req.body)
    res.status(200).json(await onlinePayments.confirmRazorpayFeePayment(req.school, body))
  } catch (error) {
    next(error)
  }
}

export const paytmWebhook: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "School tenant was not resolved.")
    }
    const params: Record<string, string> = {}
    const body = (req.body ?? {}) as Record<string, unknown>
    const query = (req.query ?? {}) as Record<string, unknown>
    for (const [key, value] of Object.entries({ ...query, ...body })) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        params[key] = String(value)
      }
    }
    const result = await onlinePayments.handlePaytmCallback(req.school, params)
    res.status(200).json({ ok: true, ...result })
  } catch (error) {
    next(error)
  }
}