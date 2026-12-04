import type { RequestHandler } from "express"
import { z } from "zod"

import { ApiError } from "../platform/errors"
import { getActiveAcademicYear } from "../school/academic-years/academic-years.service"
import * as attachments from "./homework-attachments.service"
import {
  homeworkAttachmentIntentSchema,
  homeworkCreateSchema,
  homeworkDailyQuerySchema,
  homeworkTeacherDailyQuerySchema,
  homeworkUpdateSchema,
} from "./homework.schemas"
import * as portalHomework from "./portal-homework.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") ?? undefined,
    correlationId: req.requestId,
  }
}

function portalUser(req: Parameters<RequestHandler>[0]) {
  if (!req.school || !req.portalUser) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return { school: req.school, user: req.portalUser, session: { selectedStudentId: req.portalSession?.selectedStudentId ?? null } }
}

export const portalDailyHomework: RequestHandler = async (req, res, next) => {
  try {
    const { school, user, session } = portalUser(req)
    if (!["student", "parent"].includes(user.role)) {
      throw new ApiError(403, "FORBIDDEN", "This view is not available for your role.")
    }
    const query = homeworkDailyQuerySchema.parse(req.query)
    res.status(200).json(await portalHomework.portalStudentParentHomework(school, user, session, query.date))
  } catch (error) {
    next(error)
  }
}

export const portalTeacherScopes: RequestHandler = async (req, res, next) => {
  try {
    const { school, user } = portalUser(req)
    if (user.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can view homework scopes.")
    }
    const yearId = z.string().uuid().parse(req.query.academicYearId)
    res.status(200).json(await portalHomework.portalTeacherScopes(school, user.entityId, yearId))
  } catch (error) {
    next(error)
  }
}

export const portalTeacherDailyHomework: RequestHandler = async (req, res, next) => {
  try {
    const { school, user } = portalUser(req)
    if (user.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can manage homework.")
    }
    const query = homeworkTeacherDailyQuerySchema.parse(req.query)
    res.status(200).json(await portalHomework.portalTeacherListHomework(school, user.entityId, query))
  } catch (error) {
    next(error)
  }
}

export const portalTeacherCreateHomework: RequestHandler = async (req, res, next) => {
  try {
    const { school, user } = portalUser(req)
    if (user.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can create homework.")
    }
    const body = homeworkCreateSchema.parse(req.body)
    res.status(201).json({
      homework: await portalHomework.portalTeacherCreateHomework(school, user.entityId, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const portalTeacherUpdateHomework: RequestHandler = async (req, res, next) => {
  try {
    const { school, user } = portalUser(req)
    if (user.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can edit homework.")
    }
    const homeworkId = String(req.params.id ?? "")
    if (!homeworkId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Homework id is required.")
    }
    const body = homeworkUpdateSchema.parse(req.body)
    res.status(200).json({
      homework: await portalHomework.portalTeacherUpdateHomework(school, user.entityId, homeworkId, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const portalTeacherPublishHomework: RequestHandler = async (req, res, next) => {
  try {
    const { school, user } = portalUser(req)
    if (user.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can publish homework.")
    }
    const homeworkId = String(req.params.id ?? "")
    if (!homeworkId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Homework id is required.")
    }
    res.status(200).json({
      homework: await portalHomework.portalTeacherPublishHomework(school, user.entityId, homeworkId, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const portalTeacherAttachmentIntent: RequestHandler = async (req, res, next) => {
  try {
    const { school, user } = portalUser(req)
    if (user.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can upload attachments.")
    }
    const homeworkId = String(req.params.id ?? "")
    if (!homeworkId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Homework id is required.")
    }
    const body = homeworkAttachmentIntentSchema.parse(req.body)
    res.status(200).json(
      await attachments.createHomeworkAttachmentIntent(
        school,
        homeworkId,
        { kind: "staff", id: user.entityId },
        body,
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const portalTeacherCompleteAttachment: RequestHandler = async (req, res, next) => {
  try {
    const { school, user } = portalUser(req)
    if (user.role !== "teacher") {
      throw new ApiError(403, "FORBIDDEN", "Only teachers can upload attachments.")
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
        school,
        homeworkId,
        uploadId,
        displayName,
        { kind: "staff", id: user.entityId },
      ),
    )
  } catch (error) {
    next(error)
  }
}

export const portalHomeworkAttachmentDownload: RequestHandler = async (req, res, next) => {
  try {
    const { school, user, session } = portalUser(req)
    if (!["student", "parent"].includes(user.role)) {
      throw new ApiError(403, "FORBIDDEN", "This download is not available for your role.")
    }
    const homeworkId = String(req.params.homeworkId ?? "")
    const attachmentId = String(req.params.attachmentId ?? "")
    if (!homeworkId || !attachmentId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Homework id and attachment id are required.")
    }
    res.status(200).json(
      await portalHomework.portalDownloadHomeworkAttachment(school, user, session, homeworkId, attachmentId),
    )
  } catch (error) {
    next(error)
  }
}

export const portalTeacherActiveYear: RequestHandler = async (_req, res, next) => {
  try {
    const { school } = portalUser(_req)
    const year = await getActiveAcademicYear(school.id)
    if (!year) {
      throw new ApiError(404, "NO_ACTIVE_YEAR", "No active academic year is set for this school.")
    }
    res.status(200).json({ academicYear: { id: year.id, name: year.name } })
  } catch (error) {
    next(error)
  }
}