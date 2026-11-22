import { Router } from "express"

import {
  requireCsrf,
  requireOrigin,
  requirePlatformAdmin,
} from "./auth.middleware"
import * as controller from "./auth.controller"

export const authRouter = Router()

authRouter.post("/login", requireOrigin, controller.login)
authRouter.post("/forgot-password", requireOrigin, controller.forgotPassword)
authRouter.post("/verify-reset-otp", requireOrigin, controller.verifyResetOtp)
authRouter.post("/resend-reset-otp", requireOrigin, controller.resendResetOtp)
authRouter.post("/reset-password", requireOrigin, controller.resetPassword)
authRouter.post("/refresh", requireOrigin, requireCsrf, controller.refresh)
authRouter.post("/logout", requireOrigin, requireCsrf, controller.logout)
authRouter.get("/me", requirePlatformAdmin, controller.me)
authRouter.post(
  "/change-password",
  requireOrigin,
  requireCsrf,
  requirePlatformAdmin,
  controller.changePassword,
)
