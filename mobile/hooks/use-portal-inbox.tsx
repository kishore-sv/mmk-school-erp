import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { AppState, type AppStateStatus } from "react-native"
import * as Notifications from "expo-notifications"
import Toast from "react-native-toast-message"
import { router } from "expo-router"

import { notificationActionHref } from "../lib/notification-navigation"
export { notificationBadgeLabel } from "../lib/notification-badge"
import { inboxUnreadCount } from "../services/portal/announcements-api"
import { subscribeAnnouncementRealtime } from "../services/realtime/announcement-realtime"
import { fetchUnreadCount } from "../services/realtime/notifications-api"
import {
  subscribeNotificationNew,
  subscribeNotificationRealtime,
} from "../services/realtime/notification-realtime"
import type { NotificationDto } from "../services/realtime/protocol"
import { useAuth } from "./use-auth"

const DEDUPE_MAX = 200

type PortalInboxState = {
  notificationUnreadCount: number
  hasUnreadAnnouncements: boolean
  reconcileNotifications: () => Promise<void>
  reconcileAnnouncements: () => Promise<void>
}

const PortalInboxContext = createContext<PortalInboxState | null>(null)

function rememberDedupe(set: Set<string>, queue: string[], id: string): boolean {
  if (set.has(id)) {
    return true
  }
  set.add(id)
  queue.push(id)
  while (queue.length > DEDUPE_MAX) {
    const oldest = queue.shift()
    if (oldest) set.delete(oldest)
  }
  return false
}

function showInAppNotificationToast(item: NotificationDto, onPress: () => void): void {
  Toast.show({
    type: "portalNotification",
    text1: item.title?.trim() || "New notification",
    text2: item.body?.trim() || undefined,
    position: "top",
    visibilityTime: 4500,
    onPress,
    props: { notificationId: item.id },
  })
}

function extractPushRecipientId(data: Record<string, unknown>): string | null {
  const raw = data.notificationRecipientId ?? data.notification_recipient_id
  return typeof raw === "string" && raw.trim() ? raw.trim() : null
}

export function PortalInboxProvider({ children }: { children: ReactNode }) {
  const { user, getAccessToken, status } = useAuth()
  const [notificationUnreadCount, setNotificationUnreadCount] = useState(0)
  const [hasUnreadAnnouncements, setHasUnreadAnnouncements] = useState(false)
  const seenNotificationIds = useRef(new Set<string>())
  const seenQueue = useRef<string[]>([])
  const reconcilingNotifications = useRef(false)
  const reconcilingAnnouncements = useRef(false)
  const appState = useRef<AppStateStatus>(AppState.currentState as AppStateStatus)

  const reconcileNotifications = useCallback(async () => {
    const activeUser = user
    const token = getAccessToken()
    if (!activeUser || !token || status !== "authenticated") {
      return
    }
    if (reconcilingNotifications.current) {
      return
    }
    reconcilingNotifications.current = true
    try {
      const result = await fetchUnreadCount(activeUser.schoolCode, token).catch(() => null)
      if (result && typeof result.count === "number") {
        setNotificationUnreadCount(result.count)
      }
    } finally {
      reconcilingNotifications.current = false
    }
  }, [user, getAccessToken, status])

  const reconcileAnnouncements = useCallback(async () => {
    const activeUser = user
    const token = getAccessToken()
    if (!activeUser || !token || status !== "authenticated") {
      return
    }
    if (reconcilingAnnouncements.current) {
      return
    }
    reconcilingAnnouncements.current = true
    try {
      const result = await inboxUnreadCount(activeUser.schoolCode, token).catch(() => null)
      if (result && typeof result.count === "number") {
        setHasUnreadAnnouncements(result.count > 0)
      }
    } finally {
      reconcilingAnnouncements.current = false
    }
  }, [user, getAccessToken, status])

  const handleForegroundNotification = useCallback(
    (item: NotificationDto) => {
      if (!user) return
      if (rememberDedupe(seenNotificationIds.current, seenQueue.current, item.id)) {
        return
      }
      void reconcileNotifications()
      if (appState.current !== "active") {
        return
      }
      const href = notificationActionHref(item, user.role)
      showInAppNotificationToast(item, () => {
        Toast.hide()
        if (href) {
          router.push(href as never)
        }
      })
    },
    [user, reconcileNotifications],
  )

  useEffect(() => {
    seenNotificationIds.current.clear()
    seenQueue.current = []
    if (status !== "authenticated" || !user) {
      setNotificationUnreadCount(0)
      setHasUnreadAnnouncements(false)
      return
    }
    void reconcileNotifications()
    void reconcileAnnouncements()
  }, [user?.accountId, user?.schoolCode, status, reconcileNotifications, reconcileAnnouncements])

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      appState.current = next
    })
    return () => sub.remove()
  }, [])

  useEffect(() => {
    if (status !== "authenticated" || !user) {
      return
    }
    return subscribeNotificationRealtime((reason) => {
      if (
        reason === "notification:unread-count" ||
        reason === "notification:reconcile" ||
        reason === "notification:new"
      ) {
        void reconcileNotifications()
      }
    })
  }, [status, user, reconcileNotifications])

  useEffect(() => {
    if (status !== "authenticated" || !user) {
      return
    }
    return subscribeAnnouncementRealtime((reason) => {
      if (reason === "announcement:inbox-changed" || reason === "announcement:reconcile") {
        void reconcileAnnouncements()
      }
    })
  }, [status, user, reconcileAnnouncements])

  useEffect(() => {
    if (status !== "authenticated" || !user) {
      return
    }
    return subscribeNotificationNew((item) => {
      handleForegroundNotification(item)
    })
  }, [status, user, handleForegroundNotification])

  useEffect(() => {
    if (status !== "authenticated" || !user) {
      return
    }
    const subscription = Notifications.addNotificationReceivedListener((response) => {
      if (appState.current !== "active") {
        return
      }
      const data = (response.request.content.data ?? {}) as Record<string, unknown>
      const recipientId = extractPushRecipientId(data)
      if (recipientId && rememberDedupe(seenNotificationIds.current, seenQueue.current, recipientId)) {
        return
      }
      void reconcileNotifications()
    })
    return () => subscription.remove()
  }, [status, user, reconcileNotifications])

  const value = useMemo(
    () => ({
      notificationUnreadCount,
      hasUnreadAnnouncements,
      reconcileNotifications,
      reconcileAnnouncements,
    }),
    [notificationUnreadCount, hasUnreadAnnouncements, reconcileNotifications, reconcileAnnouncements],
  )

  return <PortalInboxContext.Provider value={value}>{children}</PortalInboxContext.Provider>
}

export function usePortalInbox(): PortalInboxState {
  const ctx = useContext(PortalInboxContext)
  if (!ctx) {
    throw new Error("usePortalInbox must be used within PortalInboxProvider")
  }
  return ctx
}

export function usePortalInboxOptional(): PortalInboxState | null {
  return useContext(PortalInboxContext)
}