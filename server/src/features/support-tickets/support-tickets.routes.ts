import { Router } from "express"

import { requireCsrf, requireOrigin, requirePasswordChanged, requirePlatformAdmin } from "../platform/auth/auth.middleware"
import * as controller from "./support-tickets.controller"

export const platformSupportTicketsRouter = Router()

platformSupportTicketsRouter.use(requirePlatformAdmin, requirePasswordChanged)
platformSupportTicketsRouter.get("/", controller.platformListTickets)
platformSupportTicketsRouter.get("/schools", controller.platformSchoolOptions)
platformSupportTicketsRouter.get("/:id", controller.platformGetTicket)
platformSupportTicketsRouter.patch("/:id/status", requireOrigin, requireCsrf, controller.platformUpdateStatus)
platformSupportTicketsRouter.post("/:id/messages", requireOrigin, requireCsrf, controller.platformPostMessage)
platformSupportTicketsRouter.get("/:id/attachment/download", controller.platformAttachmentDownload)