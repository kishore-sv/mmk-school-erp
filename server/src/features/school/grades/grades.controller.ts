import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { gradeCreateSchema, gradeUpdateSchema } from "./grades.schemas"
import * as grades from "./grades.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const listGrades: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ grades: await grades.listGrades(req.school) })
  } catch (error) {
    next(error)
  }
}

export const createGrade: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = gradeCreateSchema.parse(req.body)
    res.status(201).json({
      grade: await grades.createGrade(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const updateGrade: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The grade id is required.")
    }
    const body = gradeUpdateSchema.parse(req.body)
    res.status(200).json({
      grade: await grades.updateGrade(req.school, req.schoolAdmin.id, id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}