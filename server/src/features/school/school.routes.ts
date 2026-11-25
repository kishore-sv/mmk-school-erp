import { Router } from "express"

import { requireSchoolAvailable, requireSchoolHost, requireTenantHost } from "../../middleware/tenant-host"
import { ApiError } from "../platform/errors"
import { schoolAuthRouter } from "./auth/auth.routes"
import { tenantContext } from "./auth/auth.controller"
import { requireSchoolAdmin, requireSchoolCsrf, requireSchoolOrigin, requireSchoolPasswordChanged } from "./auth/auth.middleware"
import { brandingHandlers } from "./files/branding.controller"
import * as academicYears from "./academic-years/academic-years.controller"
import * as calendar from "./calendar/calendar.controller"
import * as profile from "./profile/profile.controller"
import * as shifts from "./shifts/shifts.controller"
import * as workingDays from "./working-days/working-days.controller"

export const schoolRouter = Router()

schoolRouter.get("/tenant/context", requireTenantHost(), tenantContext)
schoolRouter.use("/auth", schoolAuthRouter)

const protectedRouter = Router()
protectedRouter.use(requireSchoolHost("school-admin"), requireSchoolAvailable(), requireSchoolAdmin, requireSchoolPasswordChanged)
protectedRouter.get("/profile", profile.getProfile)
protectedRouter.patch("/profile", requireSchoolOrigin, requireSchoolCsrf, profile.updateProfile)
protectedRouter.get("/academic-years", academicYears.listAcademicYears)
protectedRouter.post("/academic-years", requireSchoolOrigin, requireSchoolCsrf, academicYears.createAcademicYear)
protectedRouter.patch("/academic-years/:id", requireSchoolOrigin, requireSchoolCsrf, academicYears.updateAcademicYear)
protectedRouter.post(
  "/academic-years/:id/activate",
  requireSchoolOrigin,
  requireSchoolCsrf,
  academicYears.activateAcademicYear,
)
protectedRouter.post(
  "/academic-years/:id/deactivate",
  requireSchoolOrigin,
  requireSchoolCsrf,
  academicYears.deactivateAcademicYear,
)
protectedRouter.get("/shifts", shifts.listShifts)
protectedRouter.post("/shifts", requireSchoolOrigin, requireSchoolCsrf, shifts.createShift)
protectedRouter.patch("/shifts/:id", requireSchoolOrigin, requireSchoolCsrf, shifts.updateShift)
protectedRouter.delete("/shifts/:id", requireSchoolOrigin, requireSchoolCsrf, shifts.deleteShift)
protectedRouter.get("/working-days", workingDays.getWorkingDays)
protectedRouter.patch("/working-days", requireSchoolOrigin, requireSchoolCsrf, workingDays.updateWorkingDays)
protectedRouter.get("/calendar/settings", calendar.getCalendarSettings)
protectedRouter.patch("/calendar/settings", requireSchoolOrigin, requireSchoolCsrf, calendar.patchCalendarSettings)
protectedRouter.get("/calendar/month", calendar.getCalendarMonth)
protectedRouter.post("/calendar/entries", requireSchoolOrigin, requireSchoolCsrf, calendar.createCalendarEntry)
protectedRouter.patch("/calendar/entries/:id", requireSchoolOrigin, requireSchoolCsrf, calendar.updateCalendarEntry)
protectedRouter.delete("/calendar/entries/:id", requireSchoolOrigin, requireSchoolCsrf, calendar.deleteCalendarEntry)
protectedRouter.post(
  "/calendar/default-overrides",
  requireSchoolOrigin,
  requireSchoolCsrf,
  calendar.upsertDefaultOverride,
)

const branding = brandingHandlers(
  (req) => {
    if (!req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    return { kind: "school_admin", id: req.schoolAdmin.id }
  },
  (req) => {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    return req.school.id
  },
)

protectedRouter.post("/branding/uploads", requireSchoolOrigin, requireSchoolCsrf, branding.initiate)
protectedRouter.post("/branding/uploads/:uploadId/parts", requireSchoolOrigin, requireSchoolCsrf, branding.part)
protectedRouter.post("/branding/uploads/:uploadId/complete", requireSchoolOrigin, requireSchoolCsrf, branding.complete)
protectedRouter.post("/branding/uploads/:uploadId/abort", requireSchoolOrigin, requireSchoolCsrf, branding.abort)
protectedRouter.delete("/branding/:purpose", requireSchoolOrigin, requireSchoolCsrf, branding.remove)

schoolRouter.use(protectedRouter)
