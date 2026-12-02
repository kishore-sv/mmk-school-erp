"use client"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { IconRefresh } from "@tabler/icons-react"

import { NotificationListItem } from "@/components/notifications/notification-list-item"
import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
import { fetchNotifications, fetchUnreadCount, markAllNotificationsRead, markNotificationRead } from "@/lib/realtime/notifications-api"
import type { NotificationDto } from "@/lib/realtime/protocol"

function notificationActionHref(item: NotificationDto): string | null {
  const href = item.metadata?.actionHref
  return typeof href === "string" && href.startsWith("/") ? href : null
}

export function NotificationsInbox() {
  const router = useRouter()
  const [items, setItems] = useState<NotificationDto[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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

  if (items.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{count} unread</p>
          {inboxActions}
        </div>
        <div className="rounded-lg border border-dashed bg-card">
          <ListEmptyState
            size="md"
            title="No notifications yet"
            description="In-app alerts from the platform, announcements, and other school activity will appear here."
            illustrationSrc="/illustrations/notifications_empty.svg"
          />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{count} unread</p>
        {inboxActions}
      </div>
      <ul className="divide-y rounded-lg border">
        {items.map((item) => (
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
    </div>
  )
}