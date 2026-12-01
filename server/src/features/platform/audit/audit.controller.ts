import type { RequestHandler } from "express"

import { ApiError } from "../errors"
import { platformAuditListQuerySchema } from "./audit.schemas"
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
    const query = platformAuditListQuerySchema.parse(req.query)
    res.status(200).json(await audit.listPlatformAuditEvents(query))
  } catch (error) {
    next(error)
  }
}

export const getAuditEvent: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json({ event: await audit.getPlatformAuditEvent(idParam(req)) })
  } catch (error) {
    next(error)
  }
}