import type { RequestHandler } from "express"
import { Router } from "express"

import { requireCsrf, requireOrigin } from "../platform/auth/auth.middleware"
import { requireSchoolCsrf, requireSchoolOrigin } from "../school/auth/auth.middleware"
import { requirePortalCsrf, requirePortalOrigin } from "../school/portal-auth/middleware"
import {
  archiveSchoolAnnouncementHandler,
  attachSchoolUploadHandler,
  attachmentIntentHandler,
  createSchoolAnnouncementHandler,
  downloadAttachmentHandler,
  getInboxItemHandler,
  getSchoolManagementHandler,
  inboxUnreadCountHandler,
  listInboxHandler,
  listSchoolManagementHandler,
  markAllInboxReadHandler,
  markInboxReadHandler,
  completeSchoolAttachmentUploadHandler,
  previewSchoolRecipientsHandler,
  publishSchoolAnnouncementHandler,
  removeSchoolAttachmentHandler,
  scheduleSchoolAnnouncementHandler,
  updateSchoolAnnouncementHandler,
} from "../announcements/announcements.controller"
import {
  deactivatePushTokenHandler,
  listAnnouncementsHandler,
  listConversationsHandler,
  listMessagesHandler,
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
  registerPushTokenHandler,
  sendMessageHandler,
  unreadNotificationsHandler,
} from "./realtime.controller"

function registerTenantRealtimeRoutes(router: Router, write: RequestHandler[]) {
  router.get("/notifications", listNotificationsHandler)
  router.get("/notifications/unread-count", unreadNotificationsHandler)
  router.post("/notifications/read-all", ...write, markAllNotificationsReadHandler)
  router.patch("/notifications/:id/read", ...write, markNotificationReadHandler)

  router.get("/chat/conversations", listConversationsHandler)
  router.get("/chat/conversations/:conversationId/messages", listMessagesHandler)
  router.post("/chat/conversations/:conversationId/messages", ...write, sendMessageHandler)

  router.get("/announcements", listAnnouncementsHandler)
  router.get("/announcements/inbox", listInboxHandler)
  router.get("/announcements/inbox/unread-count", inboxUnreadCountHandler)
  router.get("/announcements/inbox/:inboxId", getInboxItemHandler)
  router.patch("/announcements/inbox/:inboxId/read", ...write, markInboxReadHandler)
  router.post("/announcements/inbox/read-all", ...write, markAllInboxReadHandler)
  router.get("/announcements/:id/attachments/:attachmentId/download", downloadAttachmentHandler)

  router.post("/push-tokens", ...write, registerPushTokenHandler)
  router.post("/push-tokens/deactivate", ...write, deactivatePushTokenHandler)
}

export const schoolAdminRealtimeRouter = Router()
registerTenantRealtimeRoutes(schoolAdminRealtimeRouter, [requireSchoolOrigin, requireSchoolCsrf])

const schoolAnnouncementWrite = [requireSchoolOrigin, requireSchoolCsrf] as const
schoolAdminRealtimeRouter.get("/announcements/manage", listSchoolManagementHandler)
schoolAdminRealtimeRouter.get("/announcements/manage/:id", getSchoolManagementHandler)
schoolAdminRealtimeRouter.post("/announcements", ...schoolAnnouncementWrite, createSchoolAnnouncementHandler)
schoolAdminRealtimeRouter.patch("/announcements/:id", ...schoolAnnouncementWrite, updateSchoolAnnouncementHandler)
schoolAdminRealtimeRouter.post("/announcements/:id/preview-recipients", ...schoolAnnouncementWrite, previewSchoolRecipientsHandler)
schoolAdminRealtimeRouter.post("/announcements/:id/publish", ...schoolAnnouncementWrite, publishSchoolAnnouncementHandler)
schoolAdminRealtimeRouter.post("/announcements/:id/schedule", ...schoolAnnouncementWrite, scheduleSchoolAnnouncementHandler)
schoolAdminRealtimeRouter.post("/announcements/:id/archive", ...schoolAnnouncementWrite, archiveSchoolAnnouncementHandler)
schoolAdminRealtimeRouter.post("/announcements/:id/attachments/intent", ...schoolAnnouncementWrite, attachmentIntentHandler)
schoolAdminRealtimeRouter.post("/announcements/:id/attachments", ...schoolAnnouncementWrite, attachSchoolUploadHandler)
schoolAdminRealtimeRouter.post(
  "/announcements/:id/attachments/uploads/:uploadId/complete",
  ...schoolAnnouncementWrite,
  completeSchoolAttachmentUploadHandler,
)
schoolAdminRealtimeRouter.delete(
  "/announcements/:id/attachments/:attachmentId",
  ...schoolAnnouncementWrite,
  removeSchoolAttachmentHandler,
)

export const portalRealtimeRouter = Router()
registerTenantRealtimeRoutes(portalRealtimeRouter, [requirePortalOrigin, requirePortalCsrf])

export const mobileRealtimeRouter = Router()
registerTenantRealtimeRoutes(mobileRealtimeRouter, [])

import {
  archivePlatformAnnouncementHandler,
  attachPlatformUploadHandler,
  completePlatformAttachmentUploadHandler,
  createPlatformAnnouncementHandler,
  getPlatformManagementHandler,
  listPlatformManagementHandler,
  platformAttachmentIntentHandler,
  previewPlatformRecipientsHandler,
  publishPlatformAnnouncementHandler,
  removePlatformAttachmentHandler,
  schedulePlatformAnnouncementHandler,
  updatePlatformAnnouncementHandler,
} from "../announcements/announcements.controller"

export const platformRealtimeRouter = Router()
platformRealtimeRouter.get("/notifications", listNotificationsHandler)
platformRealtimeRouter.get("/notifications/unread-count", unreadNotificationsHandler)
platformRealtimeRouter.post("/notifications/read-all", requireOrigin, requireCsrf, markAllNotificationsReadHandler)
platformRealtimeRouter.patch("/notifications/:id/read", requireOrigin, requireCsrf, markNotificationReadHandler)
platformRealtimeRouter.post("/push-tokens", requireOrigin, requireCsrf, registerPushTokenHandler)
platformRealtimeRouter.post("/push-tokens/deactivate", requireOrigin, requireCsrf, deactivatePushTokenHandler)

const platformWrite = [requireOrigin, requireCsrf] as const
platformRealtimeRouter.get("/announcements/manage", listPlatformManagementHandler)
platformRealtimeRouter.get("/announcements/manage/:id", getPlatformManagementHandler)
platformRealtimeRouter.post("/announcements", ...platformWrite, createPlatformAnnouncementHandler)
platformRealtimeRouter.patch("/announcements/:id", ...platformWrite, updatePlatformAnnouncementHandler)
platformRealtimeRouter.post("/announcements/:id/preview-recipients", ...platformWrite, previewPlatformRecipientsHandler)
platformRealtimeRouter.post("/announcements/:id/publish", ...platformWrite, publishPlatformAnnouncementHandler)
platformRealtimeRouter.post("/announcements/:id/schedule", ...platformWrite, schedulePlatformAnnouncementHandler)
platformRealtimeRouter.post("/announcements/:id/archive", ...platformWrite, archivePlatformAnnouncementHandler)
platformRealtimeRouter.post("/announcements/:id/attachments/intent", ...platformWrite, platformAttachmentIntentHandler)
platformRealtimeRouter.post("/announcements/:id/attachments", ...platformWrite, attachPlatformUploadHandler)
platformRealtimeRouter.post(
  "/announcements/:id/attachments/uploads/:uploadId/complete",
  ...platformWrite,
  completePlatformAttachmentUploadHandler,
)
platformRealtimeRouter.delete(
  "/announcements/:id/attachments/:attachmentId",
  ...platformWrite,
  removePlatformAttachmentHandler,
)