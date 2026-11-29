import type { RequestHandler } from "express"

import { ApiError } from "../platform/errors"

export const MOBILE_CLIENT_HEADER = "x-mmk-client"

export function isMobileClient(req: { header(name: string): string | undefined }): boolean {
  return req.header(MOBILE_CLIENT_HEADER)?.trim().toLowerCase() === "mobile"
}

/** Mobile apps identify with x-mmk-client: mobile instead of browser Origin checks. */
export const requireMobileClient: RequestHandler = (req, _res, next) => {
  if (!isMobileClient(req)) {
    next(new ApiError(403, "CLIENT_REJECTED", "This endpoint is only available to the mobile application."))
    return
  }
  next()
}