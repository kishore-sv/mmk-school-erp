import type { RequestHandler } from "express"
import { randomUUID } from "node:crypto"

import { ApiError } from "../../platform/errors"
import {
  promotionBatchCreateSchema,
  promotionBulkPatchSchema,
  promotionExecuteSchema,
  promotionHistoryQuerySchema,
  promotionItemPatchSchema,
  promotionPreviewQuerySchema,
  promotionSectionPrepareSchema,
  promotionStudentsQuerySchema,
  promotionSuggestSectionsSchema,
} from "./promotion.schemas"
import * as promotion from "./promotion.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const createOrOpenBatch: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = promotionBatchCreateSchema.parse(req.body)
    res.status(200).json(
      await promotion.ensurePromotionBatch(req.school, req.schoolAdmin.id, body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const getOverview: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    res.status(200).json(await promotion.getPromotionOverview(req.school, batchId!))
  } catch (error) {
    next(error)
  }
}

export const listStudents: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const query = promotionStudentsQuerySchema.parse(req.query)
    res.status(200).json(await promotion.listPromotionStudents(req.school, batchId!, query))
  } catch (error) {
    next(error)
  }
}

export const patchStudent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const studentId = [req.params.studentId].flat()[0]
    const body = promotionItemPatchSchema.parse(req.body)
    res.status(200).json(
      await promotion.patchPromotionItem(req.school, req.schoolAdmin.id, batchId!, studentId!, body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const bulkPatchStudents: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const body = promotionBulkPatchSchema.parse(req.body)
    res.status(200).json(
      await promotion.bulkPatchPromotionItems(req.school, req.schoolAdmin.id, batchId!, body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const suggestSections: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const body = promotionSuggestSectionsSchema.parse(req.body ?? {})
    res.status(200).json(await promotion.suggestSectionAllocation(req.school, batchId!, body.gradeId))
  } catch (error) {
    next(error)
  }
}

export const suggestRolls: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const batchId = [req.params.batchId].flat()[0]
    res.status(200).json(await promotion.suggestRollNumbers(req.school, batchId!))
  } catch (error) {
    next(error)
  }
}

export const previewBatch: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const query = promotionPreviewQuerySchema.parse(req.query)
    const scope =
      query.sourceGradeId && query.sourceSectionId
        ? { sourceGradeId: query.sourceGradeId, sourceSectionId: query.sourceSectionId }
        : undefined
    res.status(200).json(await promotion.previewPromotion(req.school, batchId!, scope))
  } catch (error) {
    next(error)
  }
}

export const prepareSection: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const body = promotionSectionPrepareSchema.parse(req.body)
    res.status(200).json(
      await promotion.prepareSectionPromotion(req.school, req.schoolAdmin.id, batchId!, body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const executeBatch: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const idempotencyKey = req.header("idempotency-key")?.trim() || randomUUID()
    const body = promotionExecuteSchema.parse(req.body ?? {})
    res.status(200).json(
      await promotion.executePromotion(
        req.school,
        req.schoolAdmin.id,
        batchId!,
        idempotencyKey,
        meta(req),
        body.section,
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const listHistory: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = promotionHistoryQuerySchema.parse(req.query)
    res.status(200).json(await promotion.listPromotionHistory(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const getBatch: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    res.status(200).json(await promotion.getPromotionBatchDetail(req.school, batchId!))
  } catch (error) {
    next(error)
  }
}

export const sectionStats: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const gradeId = typeof req.query.gradeId === "string" ? req.query.gradeId : ""
    const academicYearId = typeof req.query.academicYearId === "string" ? req.query.academicYearId : ""
    if (!gradeId || !academicYearId) {
      throw new ApiError(400, "VALIDATION_ERROR", "gradeId and academicYearId are required.")
    }
    res
      .status(200)
      .json(await promotion.getSectionAllocationStats(req.school, batchId!, gradeId, academicYearId))
  } catch (error) {
    next(error)
  }
}