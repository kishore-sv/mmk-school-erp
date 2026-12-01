import { Router } from "express"

import { requirePasswordChanged, requirePlatformAdmin } from "../auth/auth.middleware"
import * as controller from "./analytics.controller"

export const analyticsRouter = Router()

analyticsRouter.get("/", requirePlatformAdmin, requirePasswordChanged, controller.show)