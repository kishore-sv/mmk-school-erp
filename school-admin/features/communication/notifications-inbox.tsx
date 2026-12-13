"use client"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { IconRefresh } from "@tabler/icons-react"

import { NotificationListItem } from "@/components/notifications/notification-list-item"
import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { fetchNotifications, fetchUnreadCount, markAllNotificationsRead, markNotificationRead } from "@/lib/realtime/notifications-api"
import type { NotificationDto } from "@/lib/realtime/protocol"

function notificationActionHref(item: NotificationDto): string | null {
  const href = item.metadata?.actionHref
  return typeof href === "string" && href.startsWith("/") ? href : null
}

type InboxFilter = "all" | "unread" | "read"

export function NotificationsInbox() {
  const router = useRouter()
  const [items, setItems] = useState<NotificationDto[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<InboxFilter>("all")

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [list, unread] = await Promise.all([fetchNotifications(), fetchUnreadCount()])
      setItems(list.items)
      setCount(unread.count)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load notifications.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const onChange = () => void load()
    const onReconcile = () => void load()
    window.addEventListener("mmk:notifications-changed", onChange)
    window.addEventListener("mmk:notifications-reconcile", onReconcile)
    return () => {
      window.removeEventListener("mmk:notifications-changed", onChange)
      window.removeEventListener("mmk:notifications-reconcile", onReconcile)
    }
  }, [load])

  const onOpen = async (item: NotificationDto) => {
    const href = notificationActionHref(item)
    if (!item.readAt) {
      await markNotificationRead(item.id)
    }
    if (href) {
      router.push(href)
      return
    }
    await load()
  }

  const inboxActions = (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={count === 0}
        onClick={() => void markAllNotificationsRead().then(load)}
      >
        Mark all as read
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-8"
        aria-label="Refresh notifications"
        disabled={loading}
        onClick={() => void load()}
      >
        <IconRefresh className="size-4" />
      </Button>
    </div>
  )

  if (loading && items.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Loading notifications…</p>
          {inboxActions}
        </div>
      </div>
    )
  }

  if (error && items.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{count} unread</p>
          {inboxActions}
        </div>
        <p className="text-sm text-destructive">{error}</p>
      </div>
    )
  }

  const filtered =
    filter === "unread" ? items.filter((item) => !item.readAt) : filter === "read" ? items.filter((item) => item.readAt) : items

  const list =
    filtered.length === 0 ? (
      <div className="rounded-lg border border-dashed bg-card">
        <ListEmptyState
          size="md"
          title={items.length === 0 ? "No notifications yet" : "No notifications in this filter"}
          description={
            items.length === 0
              ? "In-app alerts from admissions, announcements, attendance, fees, and other school activity will appear here."
              : "Try another filter or refresh the list."
          }
          illustrationSrc="/illustrations/notifications_empty.svg"
        />
      </div>
    ) : (
      <ul className="divide-y rounded-lg border">
        {filtered.map((item) => (
          <li key={item.id}>
            <NotificationListItem
              className="px-4 py-3"
              title={item.title}
              body={item.body}
              createdAt={item.createdAt}
              readAt={item.readAt}
              type={item.type}
              iconKey={item.iconKey}
              category={item.category}
              onClick={() => void onOpen(item)}
              trailing={
                !item.readAt ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      void markNotificationRead(item.id).then(load)
                    }}
                  >
                    Mark read
                  </Button>
                ) : null
              }
            />
          </li>
        ))}
      </ul>
    )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{count} unread</p>
        {inboxActions}
      </div>
      <Tabs value={filter} onValueChange={(v) => setFilter(v as InboxFilter)} className="gap-4">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">Unread</TabsTrigger>
          <TabsTrigger value="read">Read</TabsTrigger>
        </TabsList>
        <TabsContent value={filter} className="mt-0">
          {list}
        </TabsContent>
      </Tabs>
    </div>
  )
}