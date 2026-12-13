import type { RequestHandler } from "express"

import { ApiError } from "../../platform/errors"
import { resolveApplicantFromToken } from "./admission-applicant.service"

export const requireAdmissionApplicant: RequestHandler = async (req, _res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const header = req.header("x-admission-applicant-token")?.trim()
    if (!header) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    req.admissionApplicantId = await resolveApplicantFromToken(req.school.id, header)
    next()
  } catch (error) {
    next(error)
  }
}