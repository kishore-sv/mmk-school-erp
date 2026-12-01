import { Router } from "express"

import { requirePasswordChanged, requirePlatformAdmin } from "../auth/auth.middleware"
import * as controller from "./audit.controller"

export const platformAuditRouter = Router()

platformAuditRouter.use(requirePlatformAdmin, requirePasswordChanged)
platformAuditRouter.get("/", controller.listAuditEvents)
platformAuditRouter.get("/:id", controller.getAuditEvent)