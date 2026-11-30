import type { RequestHandler } from "express"
import { Router } from "express"

import { requireCsrf, requireOrigin } from "../platform/auth/auth.middleware"
import { requireSchoolCsrf, requireSchoolOrigin } from "../school/auth/auth.middleware"
import { requirePortalCsrf, requirePortalOrigin } from "../school/portal-auth/middleware"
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

  router.post("/push-tokens", ...write, registerPushTokenHandler)
  router.post("/push-tokens/deactivate", ...write, deactivatePushTokenHandler)
}

export const schoolAdminRealtimeRouter = Router()
registerTenantRealtimeRoutes(schoolAdminRealtimeRouter, [requireSchoolOrigin, requireSchoolCsrf])

export const portalRealtimeRouter = Router()
registerTenantRealtimeRoutes(portalRealtimeRouter, [requirePortalOrigin, requirePortalCsrf])

export const mobileRealtimeRouter = Router()
registerTenantRealtimeRoutes(mobileRealtimeRouter, [])

export const platformRealtimeRouter = Router()
platformRealtimeRouter.get("/notifications", listNotificationsHandler)
platformRealtimeRouter.get("/notifications/unread-count", unreadNotificationsHandler)
platformRealtimeRouter.post("/notifications/read-all", requireOrigin, requireCsrf, markAllNotificationsReadHandler)
platformRealtimeRouter.patch("/notifications/:id/read", requireOrigin, requireCsrf, markNotificationReadHandler)
platformRealtimeRouter.post("/push-tokens", requireOrigin, requireCsrf, registerPushTokenHandler)
platformRealtimeRouter.post("/push-tokens/deactivate", requireOrigin, requireCsrf, deactivatePushTokenHandler)