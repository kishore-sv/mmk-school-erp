import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { router } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { usePortalInboxOptional } from "../../hooks/use-portal-inbox"
import { notificationActionHref } from "../../lib/notification-navigation"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/realtime/notifications-api"
import { subscribeNotificationRealtime } from "../../services/realtime/notification-realtime"
import type { NotificationDto } from "../../services/realtime/protocol"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { NotificationListItem } from "./notification-list-item"

export function PortalNotificationsScreen({
  title = "Notifications",
  description = "Alerts for your account from the school.",
  showBack,
}: {
  title?: string
  description?: string
  showBack?: boolean
}) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken, ready } = useAuth()
  const portalInbox = usePortalInboxOptional()
  const [items, setItems] = useState<NotificationDto[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setItems([])
        setCount(0)
        setLoading(false)
        return
      }
      const token = getAccessToken()
      if (!token) {
        setLoading(false)
        return
      }
      if (!opts?.silent) setLoading(true)
      setError(null)
      try {
        const [list, unread] = await Promise.all([
          fetchNotifications(user.schoolCode, token),
          fetchUnreadCount(user.schoolCode, token),
        ])
        setItems(list.items)
        setCount(unread.count)
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load notifications.")
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, user?.selectedStudent?.studentId],
  )

  useEffect(() => {
    if (!ready) return
    void load()
  }, [load, ready])

  useEffect(() => {
    return subscribeNotificationRealtime((reason) => {
      if (
        reason === "notification:new" ||
        reason === "notification:unread-count" ||
        reason === "notification:reconcile"
      ) {
        void load({ silent: true })
      }
    })
  }, [load])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load({ silent: true })
  }, [load])

  async function onOpenItem(item: NotificationDto) {
    if (!user) return
    const token = getAccessToken()
    if (!token) return

    const href = notificationActionHref(item, user.role)
    if (!item.readAt) {
      await markNotificationRead(user.schoolCode, token, item.id).catch(() => undefined)
      await load({ silent: true })
      void portalInbox?.reconcileNotifications()
    }
    if (href) {
      router.push(href as never)
    }
  }

  async function onMarkRead(id: string) {
    if (!user) return
    const token = getAccessToken()
    if (!token) return
    await markNotificationRead(user.schoolCode, token, id).catch(() => undefined)
    await load({ silent: true })
    void portalInbox?.reconcileNotifications()
  }

  async function onMarkAllRead() {
    if (!user || count === 0) return
    const token = getAccessToken()
    if (!token) return
    await markAllNotificationsRead(user.schoolCode, token).catch(() => undefined)
    await load({ silent: true })
    void portalInbox?.reconcileNotifications()
  }

  const showChildSwitcher = user?.role === "parent"

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} showBack={showBack} right={showChildSwitcher ? undefined : null} />
      {loading && items.length === 0 ? (
        <View className="flex-1 items-center justify-center px-4">
          <ActivityIndicator color={PRIMARY_COLOR} />
          <Text className="mt-3 text-sm text-muted-foreground">Loading notifications…</Text>
        </View>
      ) : error ? (
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="Could not load"
          description={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : items.length === 0 ? (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}
          refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text className="mt-2 text-sm text-muted-foreground">{description}</Text>
          <View className="flex-row items-center justify-between py-3">
            <Text className="text-sm text-muted-foreground">{count} unread</Text>
            <View className="flex-row items-center gap-2">
              <Pressable
                accessibilityRole="button"
                disabled
                className="rounded-lg border border-border px-3 py-1.5 opacity-40"
              >
                <Text className="text-sm font-medium text-foreground">Mark all as read</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh notifications"
                disabled={loading}
                onPress={() => onRefresh()}
                className={`rounded-lg border border-border p-2 ${loading ? "opacity-40" : ""}`}
              >
                <Ionicons name="refresh" size={18} color="#0f172a" />
              </Pressable>
            </View>
          </View>
          <ScreenState
            illustration={require("../../assets/illustrations/no-content.png")}
            title="No notifications yet"
            description="Alerts from your school—attendance updates, fee reminders, announcements, and more—will appear here."
          />
        </ScrollView>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text className="px-4 pt-2 text-sm text-muted-foreground">{description}</Text>
          <View className="flex-row items-center justify-between px-4 py-3">
            <Text className="text-sm text-muted-foreground">{count} unread</Text>
            <View className="flex-row items-center gap-2">
              <Pressable
                accessibilityRole="button"
                disabled={count === 0}
                onPress={() => void onMarkAllRead()}
                className={`rounded-lg border border-border px-3 py-1.5 ${count === 0 ? "opacity-40" : ""}`}
              >
                <Text className="text-sm font-medium text-foreground">Mark all as read</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh notifications"
                disabled={loading}
                onPress={() => onRefresh()}
                className={`rounded-lg border border-border p-2 ${loading ? "opacity-40" : ""}`}
              >
                <Ionicons name="refresh" size={18} color="#0f172a" />
              </Pressable>
            </View>
          </View>
          <View className="mx-4 overflow-hidden rounded-xl border border-border">
            {items.map((item, index) => (
              <View key={item.id} className={index > 0 ? "border-t border-border" : ""}>
                <NotificationListItem
                  title={item.title}
                  body={item.body}
                  createdAt={item.createdAt}
                  readAt={item.readAt}
                  type={item.type}
                  iconKey={item.iconKey}
                  category={item.category}
                  onPress={() => void onOpenItem(item)}
                  trailing={
                    !item.readAt ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void onMarkRead(item.id)}
                        className="px-2 py-1"
                      >
                        <Text className="text-sm font-medium text-primary">Mark read</Text>
                      </Pressable>
                    ) : null
                  }
                />
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  )
}