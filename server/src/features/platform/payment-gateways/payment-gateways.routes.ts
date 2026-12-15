import { Router } from "express"

import { requirePasswordChanged, requirePlatformAdmin } from "../auth/auth.middleware"
import * as controller from "./payment-gateways.controller"

export const paymentGatewaysRouter = Router()

paymentGatewaysRouter.get("/", requirePlatformAdmin, requirePasswordChanged, controller.listPaymentGateways)
paymentGatewaysRouter.patch(
  "/:provider",
  requirePlatformAdmin,
  requirePasswordChanged,
  controller.updatePaymentGateway,
)