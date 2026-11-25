import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { shiftCreateSchema, shiftUpdateSchema } from "./shifts.schemas"
import * as shifts from "./shifts.service"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

export const listShifts: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ shifts: await shifts.listShifts(req.school) })
  } catch (error) {
    next(error)
  }
}

export const createShift: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = shiftCreateSchema.parse(req.body)
    res.status(201).json({
      shift: await shifts.createShift(req.school, req.schoolAdmin.id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const updateShift: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = shiftUpdateSchema.parse(req.body)
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The shift id is required.")
    }
    res.status(200).json({
      shift: await shifts.updateShift(req.school, req.schoolAdmin.id, id, body, meta(req)),
    })
  } catch (error) {
    next(error)
  }
}

export const deleteShift: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const id = [req.params.id].flat()[0]
    if (!id) {
      throw new ApiError(400, "VALIDATION_ERROR", "The shift id is required.")
    }
    await shifts.deleteShift(req.school, req.schoolAdmin.id, id, meta(req))
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}