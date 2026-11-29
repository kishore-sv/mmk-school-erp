import { Router } from "express"

import { requireSchoolAvailable, requireSchoolHost } from "../../../middleware/tenant-host"
import * as controller from "./controller"
import {
  requirePortalCsrf,
  requirePortalOrigin,
  requirePortalPasswordChanged,
  requirePortalUser,
} from "./middleware"

export const portalAuthRouter = Router()

portalAuthRouter.use(requireSchoolHost("portal"), requireSchoolAvailable())

portalAuthRouter.get("/mobile-handoff/:token", controller.consumeMobileHandoff)
portalAuthRouter.post("/login", requirePortalOrigin, controller.login)
portalAuthRouter.post("/refresh", requirePortalOrigin, requirePortalCsrf, controller.refresh)
portalAuthRouter.post("/logout", requirePortalOrigin, requirePortalCsrf, requirePortalUser(), controller.logout)
portalAuthRouter.get("/me", requirePortalUser(), controller.me)
portalAuthRouter.post("/change-password", requirePortalOrigin, requirePortalCsrf, requirePortalUser(), controller.changePassword)
portalAuthRouter.post(
  "/select-child",
  requirePortalOrigin,
  requirePortalCsrf,
  requirePortalUser("parent"),
  requirePortalPasswordChanged,
  controller.selectChild,
)

portalAuthRouter.post("/teacher/forgot-password", requirePortalOrigin, controller.forgotTeacherPassword)
portalAuthRouter.post("/teacher/verify-reset-otp", requirePortalOrigin, controller.verifyTeacherResetOtp)
portalAuthRouter.post("/teacher/reset-password", requirePortalOrigin, controller.resetTeacherPassword)