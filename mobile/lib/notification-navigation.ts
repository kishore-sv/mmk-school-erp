import type { NotificationDto } from "../services/realtime/protocol"
import type { PortalRole } from "../types/portal"
import { resolveNotificationActionHref } from "./notification-action-templates"

function actionParams(item: NotificationDto): Record<string, unknown> {
  const raw = item.metadata?.actionParams
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
}

function actionKey(item: NotificationDto): string | null {
  if (item.actionKey) return item.actionKey
  const raw = item.metadata?.actionKey
  return typeof raw === "string" ? raw : null
}

/** Maps portal notification targets to Expo Router paths for the signed-in role. */
export function notificationActionHref(item: NotificationDto, role: PortalRole): string | null {
  const portalActionHref = item.metadata?.actionHref
  const key = actionKey(item)
  if (!key) {
    if (typeof portalActionHref === "string" && portalActionHref.startsWith("/(")) {
      return portalActionHref
    }
    if (typeof portalActionHref === "string") {
      return resolveNotificationActionHref({
        actionKey: "",
        params: {},
        role,
        portalActionHref,
      })
    }
    return null
  }

  return resolveNotificationActionHref({
    actionKey: key,
    params: actionParams(item),
    role,
    portalActionHref: typeof portalActionHref === "string" ? portalActionHref : null,
  })
}