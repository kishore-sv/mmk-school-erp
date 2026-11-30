import * as Notifications from "expo-notifications"
import { router } from "expo-router"

import type { PortalRole } from "../../types/portal"

function readConversationId(data: Record<string, unknown>): string | null {
  const direct = data.conversationId ?? data.conversation_id
  if (typeof direct === "string" && direct.trim()) {
    return direct.trim()
  }
  const params = data.actionParams ?? data.action_params
  if (params && typeof params === "object" && !Array.isArray(params)) {
    const nested = (params as { conversationId?: unknown }).conversationId
    if (typeof nested === "string" && nested.trim()) {
      return nested.trim()
    }
  }
  if (typeof params === "string") {
    try {
      const parsed = JSON.parse(params) as { conversationId?: string }
      if (typeof parsed.conversationId === "string" && parsed.conversationId.trim()) {
        return parsed.conversationId.trim()
      }
    } catch {
      /* ignore */
    }
  }
  return null
}

function isChatConversationAction(data: Record<string, unknown>): boolean {
  const actionKey = data.actionKey ?? data.action_key
  return actionKey === "chat.conversation"
}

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
  if (!isChatConversationAction(data)) {
    return
  }
  const conversationId = readConversationId(data)
  if (!conversationId) {
    return
  }
  const role = getRole()
  if (!role) {
    return
  }
  navigateToChatConversation(role, conversationId)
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