import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { academicYearCreateSchema, academicYearUpdateSchema } from "./academic-years.schemas"
import * as years from "./academic-years.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const listAcademicYears: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ academicYears: await years.listAcademicYears(req.school) })
  } catch (error) {
    next(error)
  }
}

export const createAcademicYear: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = academicYearCreateSchema.parse(req.body)
    res.status(201).json({
      academicYear: await years.createAcademicYear(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const updateAcademicYear: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = academicYearUpdateSchema.parse(req.body)
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The academic year id is required.")
    }
    res.status(200).json({
      academicYear: await years.updateAcademicYear(req.school, req.schoolAdmin.id, id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const activateAcademicYear: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The academic year id is required.")
    }
    res.status(200).json({
      academicYear: await years.activateAcademicYear(req.school, req.schoolAdmin.id, id, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const deactivateAcademicYear: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The academic year id is required.")
    }
    res.status(200).json({
      academicYear: await years.deactivateAcademicYear(req.school, req.schoolAdmin.id, id, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}