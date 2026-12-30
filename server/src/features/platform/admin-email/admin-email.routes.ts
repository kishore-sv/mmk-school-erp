import { Router } from "express"

import { requireCsrf, requireOrigin, requirePasswordChanged, requirePlatformAdmin } from "../auth/auth.middleware"
import * as controller from "./admin-email.controller"

export const adminEmailRouter = Router()

adminEmailRouter.use(requirePlatformAdmin, requirePasswordChanged)

adminEmailRouter.get("/domains", controller.listDomains)
adminEmailRouter.get("/stats", controller.getStats)

adminEmailRouter.get("/senders", controller.listSenders)
adminEmailRouter.post("/senders", requireOrigin, requireCsrf, controller.createSender)
adminEmailRouter.patch("/senders/:id", requireOrigin, requireCsrf, controller.updateSender)
adminEmailRouter.post("/senders/:id/set-default", requireOrigin, requireCsrf, controller.setDefaultSender)
adminEmailRouter.post("/senders/:id/activate", requireOrigin, requireCsrf, controller.activateSender)
adminEmailRouter.post("/senders/:id/deactivate", requireOrigin, requireCsrf, controller.deactivateSender)

adminEmailRouter.get("/sent", controller.listSent)
adminEmailRouter.get("/sent/:id", controller.getSentDetail)

adminEmailRouter.post("/compose/send", requireOrigin, requireCsrf, controller.sendEmail)

adminEmailRouter.get("/drafts", controller.listDrafts)
adminEmailRouter.post("/drafts", requireOrigin, requireCsrf, controller.createDraft)
adminEmailRouter.get("/drafts/:id", controller.getDraft)
adminEmailRouter.patch("/drafts/:id", requireOrigin, requireCsrf, controller.updateDraft)
adminEmailRouter.delete("/drafts/:id", requireOrigin, requireCsrf, controller.deleteDraft)

adminEmailRouter.post("/attachments/uploads", requireOrigin, requireCsrf, controller.initiateAttachmentUpload)
adminEmailRouter.post(
  "/attachments/uploads/complete",
  requireOrigin,
  requireCsrf,
  controller.completeAttachmentUpload,
)
adminEmailRouter.get("/attachments/:uploadId/download", controller.downloadAttachment)