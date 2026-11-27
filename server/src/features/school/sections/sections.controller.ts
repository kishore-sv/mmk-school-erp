import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import {
  sectionCopyFromYearSchema,
  sectionCreateSchema,
  sectionListQuerySchema,
  sectionUpdateSchema,
} from "./sections.schemas"
import * as sections from "./sections.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const listSections: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = sectionListQuerySchema.parse(req.query)
    res.status(200).json({
      sections: await sections.listSections(req.school, query.academicYearId, query.gradeId),
    })
  } catch (error) {
    next(error)
  }
}

export const copySectionsFromYear: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = sectionCopyFromYearSchema.parse(req.body)
    res.status(200).json(
      await sections.copySectionsFromPreviousYear(req.school, req.schoolAdmin.id, body, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const createSection: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = sectionCreateSchema.parse(req.body)
    res.status(201).json({
      section: await sections.createSection(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const updateSection: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The section id is required.")
    }
    const body = sectionUpdateSchema.parse(req.body)
    res.status(200).json({
      section: await sections.updateSection(req.school, req.schoolAdmin.id, id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const deleteSection: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The section id is required.")
    }
    await sections.deleteSection(req.school, req.schoolAdmin.id, id, meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}