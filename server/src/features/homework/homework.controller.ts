import type { RequestHandler } from "express"

import { ApiError } from "../platform/errors"
import * as attachments from "./homework-attachments.service"
import {
  homeworkAttachmentIntentSchema,
  homeworkCreateSchema,
  homeworkListQuerySchema,
  homeworkSectionSubjectsQuerySchema,
  homeworkUpdateSchema,
} from "./homework.schemas"
import * as homework from "./homework.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? undefined,
    correlationId: req.requestId,
  }
}

export const listHomework: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(401, "UNAUTHORIZED", "School context is required.")
    }
    const query = homeworkListQuerySchema.parse(req.query)
    res.status(200).json({
      items: await homework.listHomeworkForDay(req.school, {
        ...query,
        includeArchived: query.includeArchived ?? false,
      }),
    })
  } catch (error) {
    next(error)
  }
}

export const listSectionSubjects: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(401, "UNAUTHORIZED", "School context is required.")
    }
    const query = homeworkSectionSubjectsQuerySchema.parse(req.query)
    res.status(200).json({
      subjects: await homework.listSubjectsForSection(
        req.school,
        query.academicYearId,
        query.gradeId,
        query.sectionId,
      ),
    })
  } catch (error) {
    next(error)
  }
}

export const createHomework: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHORIZED", "School admin context is required.")
    }
    const body = homeworkCreateSchema.parse(req.body)
    res.status(201).json({
      homework: await homework.createHomeworkAdmin(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const updateHomework: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHORIZED", "School admin context is required.")
    }
    const homeworkId = String(req.params.id ?? "")
    if (!homeworkId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Homework id is required.")
    }
    const body = homeworkUpdateSchema.parse(req.body)
    res.status(200).json({
      homework: await homework.updateHomeworkAdmin(req.school, req.schoolAdmin.id, homeworkId, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const archiveHomework: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHORIZED", "School admin context is required.")
    }
    const homeworkId = String(req.params.id ?? "")
    if (!homeworkId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Homework id is required.")
    }
    res.status(200).json({
      homework: await homework.archiveHomeworkAdmin(req.school, req.schoolAdmin.id, homeworkId, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const publishHomework: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHORIZED", "School admin context is required.")
    }
    const homeworkId = String(req.params.id ?? "")
    if (!homeworkId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Homework id is required.")
    }
    res.status(200).json({
      homework: await homework.publishHomework(
        req.school,
        { kind: "school_admin", id: req.schoolAdmin.id },
        homeworkId,
        meta(req),
      ),
    })
  } catch (error) {
    next(error)
  }
}

export const attachmentIntent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHORIZED", "School admin context is required.")
    }
    const homeworkId = String(req.params.id ?? "")
    if (!homeworkId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Homework id is required.")
    }
    const body = homeworkAttachmentIntentSchema.parse(req.body)
    res.status(200).json(
      await attachments.createHomeworkAttachmentIntent(
        req.school,
        homeworkId,
        { kind: "school_admin", id: req.schoolAdmin.id },
        body,
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const completeAttachment: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHORIZED", "School admin context is required.")
    }
    const homeworkId = String(req.params.id ?? "")
    const uploadId = String(req.params.uploadId ?? "")
  if (!homeworkId || !uploadId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Homework id and upload id are required.")
    }
    const displayName = String((req.body as { displayName?: string })?.displayName ?? "").trim()
    if (!displayName) {
      throw new ApiError(400, "VALIDATION_ERROR", "displayName is required.")
    }
    res.status(200).json(
      await attachments.completeHomeworkAttachment(
        req.school,
        homeworkId,
        uploadId,
        displayName,
        { kind: "school_admin", id: req.schoolAdmin.id },
      ),
    )
  } catch (error) {
    next(error)
  }
}