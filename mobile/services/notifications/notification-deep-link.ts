import * as Notifications from "expo-notifications"
import { router } from "expo-router"

import { notificationHrefFromPushData } from "../../lib/push-notification-navigation"
import type { PortalRole } from "../../types/portal"

export function chatConversationPath(role: PortalRole, conversationId: string): string {
  if (role === "teacher") {
    return `/(teacher)/communication/${conversationId}`
  }
  return `/(parent)/communication/${conversationId}`
}

export function navigateToChatConversation(role: PortalRole, conversationId: string): void {
  if (role !== "teacher" && role !== "parent") {
    return
  }
  router.push(chatConversationPath(role, conversationId))
}

function navigateFromNotificationData(data: Record<string, unknown>, getRole: () => PortalRole | null): void {
  const role = getRole()
  if (!role) {
    return
  }
  const href = notificationHrefFromPushData(data, role)
  if (!href) {
    return
  }
  router.push(href as never)
}

export function setupNotificationDeepLinks(getRole: () => PortalRole | null): () => void {
  void Notifications.getLastNotificationResponseAsync().then((response) => {
    if (!response) {
      return
    }
    const data = response.notification.request.content.data as Record<string, unknown>
    navigateFromNotificationData(data ?? {}, getRole)
  })

  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as Record<string, unknown>
    navigateFromNotificationData(data ?? {}, getRole)
  })

  return () => subscription.remove()
}