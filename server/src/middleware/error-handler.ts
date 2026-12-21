import type { ErrorRequestHandler } from "express"
import { ZodError } from "zod"

import { resetDbConnection } from "../db"
import { ApiError } from "../features/platform/errors"
import { mapKnownRequestError, requestErrorLogMeta } from "../lib/map-request-error"
import { log } from "../utils/logger"

function isBrokenPostgresConnection(error: unknown): boolean {
  const meta = requestErrorLogMeta(error)
  const text = meta.error ?? ""
  return text.includes("ERR_POSTGRES_INVALID_MESSAGE") || text.includes("Failed to read data")
}

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (res.headersSent) {
    return
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the submitted fields.",
        requestId: req.requestId,
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    })
    return
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        requestId: req.requestId,
        details: error.details,
      },
    })
    return
  }

  if (isBrokenPostgresConnection(error)) {
    resetDbConnection()
  }

  const mapped = mapKnownRequestError(error)
  if (mapped) {
    log("warn", "request failed", {
      requestId: req.requestId,
      code: mapped.code,
      ...requestErrorLogMeta(error),
    })
    res.status(mapped.status).json({
      error: {
        code: mapped.code,
        message: mapped.message,
        requestId: req.requestId,
        details: mapped.details,
      },
    })
    return
  }

  log("error", "request failed", {
    requestId: req.requestId,
    ...requestErrorLogMeta(error),
    ...(error instanceof Error && error.stack && process.env.NODE_ENV !== "production"
      ? { stack: error.stack }
      : {}),
  })

  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong on our side. Try again in a moment.",
      requestId: req.requestId,
    },
  })
}
