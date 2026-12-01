import { useCallback, useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { router, useLocalSearchParams } from "expo-router"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { formatDisplayDateTime } from "../../lib/format-display-date"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import {
  inboxUnreadCount,
  listAnnouncementInbox,
  markAllInboxRead,
} from "../../services/portal/announcements-api"
import { getMobileRealtimeSocket } from "../../services/realtime/socket-client"
import { RealtimeEvents } from "../../services/realtime/protocol"
import type { AnnouncementInboxDto } from "../../types/announcements"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { AnnouncementsEmptyState } from "./announcements-empty-state"

function inboxListHref(rolePrefix: "parent" | "student" | "teacher", inboxId: string) {
  return `/${rolePrefix === "parent" ? "(parent)" : rolePrefix === "student" ? "(student)" : "(teacher)"}/announcements/${inboxId}`
}

export function AnnouncementsInboxScreen({
  rolePrefix,
  showBack,
}: {
  rolePrefix: "parent" | "student" | "teacher"
  showBack?: boolean
}) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken, ready } = useAuth()
  const params = useLocalSearchParams<{ announcementId?: string }>()
  const initialAnnouncementId = typeof params.announcementId === "string" ? params.announcementId : null

  const [items, setItems] = useState<AnnouncementInboxDto[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [query, setQuery] = useState("")
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setItems([])
        setLoading(false)
        return [] as AnnouncementInboxDto[]
      }
      const token = getAccessToken()
      if (!token) {
        setLoading(false)
        return []
      }
      if (!opts?.silent) setLoading(true)
      setError(null)
      try {
        const [inbox, count] = await Promise.all([
          listAnnouncementInbox(user.schoolCode, token),
          inboxUnreadCount(user.schoolCode, token),
        ])
        setItems(inbox.items)
        setNextCursor(inbox.nextCursor)
        setUnread(count.count)
        if (count.count === 0 && inbox.items.length > 0) {
          void markAllInboxRead(user.schoolCode, token)
        }
        return inbox.items
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load announcements.")
        return []
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, user?.selectedStudent?.studentId],
  )

  useEffect(() => {
    if (!ready) return
    void load().then((list) => {
      if (!initialAnnouncementId) return
      const match = list.find((item) => item.announcementId === initialAnnouncementId)
      if (match) {
        router.push(inboxListHref(rolePrefix, match.id) as never)
      }
    })
  }, [initialAnnouncementId, load, ready, rolePrefix])

  useEffect(() => {
    const socket = getMobileRealtimeSocket()
    if (!socket) return
    const refresh = () => void load({ silent: true })
    socket.on(RealtimeEvents.announcementNew, refresh)
    socket.on(RealtimeEvents.announcementUpdated, refresh)
    socket.on(RealtimeEvents.announcementArchived, refresh)
    return () => {
      socket.off(RealtimeEvents.announcementNew, refresh)
      socket.off(RealtimeEvents.announcementUpdated, refresh)
      socket.off(RealtimeEvents.announcementArchived, refresh)
    }
  }, [load])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load({ silent: true })
  }, [load])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (unreadOnly && item.readAt) return false
      if (query.trim() && !item.title.toLowerCase().includes(query.trim().toLowerCase())) return false
      return true
    })
  }, [items, query, unreadOnly])

  async function loadMore() {
    if (!nextCursor || loadingMore || !user) return
    const token = getAccessToken()
    if (!token) return
    setLoadingMore(true)
    try {
      const page = await listAnnouncementInbox(user.schoolCode, token, nextCursor)
      setItems((prev) => [...prev, ...page.items])
      setNextCursor(page.nextCursor)
    } finally {
      setLoadingMore(false)
    }
  }

  async function onMarkAllRead() {
    if (!user || unread === 0) return
    const token = getAccessToken()
    if (!token) return
    await markAllInboxRead(user.schoolCode, token).catch(() => undefined)
    await load({ silent: true })
  }

  const showChildSwitcher = user?.role === "parent"

  const ListHeader = (
    <View className="gap-3 border-b border-border bg-background px-4 pb-3 pt-2">
      <Text className="text-sm text-muted-foreground">School and platform announcements for your account.</Text>
      <View className="flex-row items-center gap-2 rounded-xl border border-border bg-muted px-3">
        <Ionicons name="search-outline" size={18} color="#737373" />
        <TextInput
          className="min-h-10 flex-1 py-2 text-base text-foreground"
          placeholder="Search announcements"
          placeholderTextColor="#737373"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <Pressable
          accessibilityRole="button"
          onPress={() => setUnreadOnly((v) => !v)}
          className={`rounded-lg px-3 py-1.5 ${unreadOnly ? "bg-primary" : "border border-border"}`}
        >
          <Text className={`text-sm font-medium ${unreadOnly ? "text-primary-foreground" : "text-foreground"}`}>
            Unread
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={unread === 0}
          onPress={() => void onMarkAllRead()}
          className={`rounded-lg border border-border px-3 py-1.5 ${unread === 0 ? "opacity-40" : ""}`}
        >
          <Text className="text-sm font-medium text-foreground">Mark all read</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh announcements"
          disabled={loading}
          onPress={() => onRefresh()}
          className={`rounded-lg border border-border p-2 ${loading ? "opacity-40" : ""}`}
        >
          <Ionicons name="refresh" size={18} color="#0f172a" />
        </Pressable>
        <Text className="ml-auto text-xs text-muted-foreground">{unread} unread</Text>
      </View>
    </View>
  )

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Announcements" showBack={showBack} right={showChildSwitcher ? undefined : null} />
      {loading && items.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={PRIMARY_COLOR} />
        </View>
      ) : error ? (
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="Could not load"
          description={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={ListHeader}
          refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{
            flexGrow: filtered.length === 0 ? 1 : undefined,
            paddingBottom: insets.bottom + 16,
          }}
          ListEmptyComponent={
            !loading
              ? () => (
                  <AnnouncementsEmptyState
                    title={items.length === 0 ? "No announcements yet" : "No announcements match your search"}
                    description={
                      items.length === 0
                        ? "When your school or platform publishes one, it will show up in this inbox."
                        : "Try a different search term or turn off the unread filter."
                    }
                  />
                )
              : undefined
          }
          ItemSeparatorComponent={() => <View className="h-px bg-border" />}
          renderItem={({ item }) => {
            const fromName = item.fromName ?? (item.scope === "platform" ? "MMK Platform" : "School")
            const isUnread = !item.readAt
            return (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(inboxListHref(rolePrefix, item.id) as never)}
                className="bg-background px-4 py-3 active:bg-accent"
              >
                <View className="flex-row items-center gap-2">
                  {isUnread ? <View className="h-2 w-2 rounded-full bg-primary" /> : <View className="h-2 w-2" />}
                  <Text
                    className={`min-w-0 flex-1 text-sm font-medium ${isUnread ? "text-foreground" : "text-muted-foreground"}`}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                  {(item.attachmentCount ?? 0) > 0 ? (
                    <Ionicons name="attach-outline" size={16} color="#737373" />
                  ) : null}
                </View>
                <Text className="mt-1 text-xs text-muted-foreground">
                  {fromName} · {formatDisplayDateTime(item.publishedAt)}
                </Text>
                <Text className="mt-1 text-xs leading-relaxed text-muted-foreground" numberOfLines={2}>
                  {item.body}
                </Text>
              </Pressable>
            )
          }}
          ListFooterComponent={
            nextCursor
              ? () => (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void loadMore()}
                    className="mx-4 mt-4 items-center rounded-xl border border-border py-3"
                    disabled={loadingMore}
                  >
                    {loadingMore ? (
                      <ActivityIndicator color={PRIMARY_COLOR} />
                    ) : (
                      <Text className="text-sm font-medium text-foreground">Load more</Text>
                    )}
                  </Pressable>
                )
              : undefined
          }
        />
      )}
    </View>
  )
}