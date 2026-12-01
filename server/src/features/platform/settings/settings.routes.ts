import { Router } from "express"

import { requirePasswordChanged, requirePlatformAdmin } from "../auth/auth.middleware"
import * as controller from "./settings.controller"

export const settingsRouter = Router()

settingsRouter.get("/", requirePlatformAdmin, requirePasswordChanged, controller.show)