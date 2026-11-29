import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { auditListQuerySchema } from "./audit.schemas"
import * as audit from "./audit.service"

function idParam(req: Parameters<RequestHandler>[0]): string {
  const id = [req.params.id].flat()[0]
  if (!id) {
    throw new ApiError(400, "VALIDATION_ERROR", "The audit record id is required.")
  }
  return id
}

export const listAuditEvents: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const query = auditListQuerySchema.parse(req.query)
    res.status(200).json(await audit.listAuditEvents(req.school, query))
  } catch (error) {
    next(error)
  }
}

export const getAuditEvent: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    res.status(200).json({ event: await audit.getAuditEvent(req.school, idParam(req)) })
  } catch (error) {
    next(error)
  }
}