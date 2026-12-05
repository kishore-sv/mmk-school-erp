import { Router } from "express"

import { requirePasswordChanged, requirePlatformAdmin } from "../auth/auth.middleware"
import * as controller from "./monitoring.controller"

export const monitoringRouter = Router()

monitoringRouter.use(requirePlatformAdmin, requirePasswordChanged)
monitoringRouter.get("/health", controller.health)
monitoringRouter.get("/queues", controller.queues)