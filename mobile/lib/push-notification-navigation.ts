import type { PortalRole } from "../types/portal"
import { resolveNotificationActionHref } from "./notification-action-templates"

function readString(data: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = data[key]
    if (typeof value === "string" && value.trim()) {
      return value.trim()
    }
  }
  return null
}

function parseActionParams(data: Record<string, unknown>): Record<string, unknown> {
  const raw = data.actionParams ?? data.action_params
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      /* ignore */
    }
  }
  return {}
}

/** Resolve Expo Router path from FCM notification `data` (system tray tap). */
export function notificationHrefFromPushData(
  data: Record<string, unknown>,
  role: PortalRole,
): string | null {
  const precomputed = readString(data, "mobileActionHref", "mobile_action_href")
  if (precomputed?.startsWith("/(")) {
    return precomputed
  }

  const actionKey = readString(data, "actionKey", "action_key")
  if (!actionKey) {
    return null
  }

  return resolveNotificationActionHref({
    actionKey,
    params: parseActionParams(data),
    role,
    portalActionHref: null,
  })
}