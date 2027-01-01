import type { RequestHandler } from "express"

import { ApiError } from "../platform/errors"
import { attachSchoolByCode } from "./school-lookup"
import { schoolCodeSchema } from "./schemas"
import { requirePortalUser } from "../school/portal-auth/middleware"

export const requireMobileSchoolFromHeader: RequestHandler = async (req, _res, next) => {
  try {
    const raw = req.header("x-mmk-school-code")
    if (!raw?.trim()) {
      throw new ApiError(400, "SCHOOL_CODE_REQUIRED", "A school code is required.")
    }
    const school = await attachSchoolByCode(schoolCodeSchema.parse(raw))
    req.school = school
    next()
  } catch (error) {
    next(error)
  }
}

export const requireMobilePortalUser = requirePortalUser()

export const requireMobileParentPortalUser = requirePortalUser("parent")

export const requireMobileDriverUser = requirePortalUser("driver")