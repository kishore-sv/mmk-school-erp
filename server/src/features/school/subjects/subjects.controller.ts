import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { subjectCreateSchema, subjectUpdateSchema } from "./subjects.schemas"
import * as subjects from "./subjects.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const listSubjects: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ subjects: await subjects.listSubjects(req.school) })
  } catch (error) {
    next(error)
  }
}

export const createSubject: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = subjectCreateSchema.parse(req.body)
    res.status(201).json({
      subject: await subjects.createSubject(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const updateSubject: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The subject id is required.")
    }
    const body = subjectUpdateSchema.parse(req.body)
    res.status(200).json({
      subject: await subjects.updateSubject(req.school, req.schoolAdmin.id, id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const deleteSubject: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The subject id is required.")
    }
    await subjects.deleteSubject(req.school, req.schoolAdmin.id, id, meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}