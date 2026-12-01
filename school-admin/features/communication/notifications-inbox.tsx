"use client"

import { useCallback, useEffect, useState } from "react"

import { NotificationListItem } from "@/components/notifications/notification-list-item"
import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
import { fetchNotifications, fetchUnreadCount, markAllNotificationsRead, markNotificationRead } from "@/lib/realtime/notifications-api"
import type { NotificationDto } from "@/lib/realtime/protocol"

export function NotificationsInbox() {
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

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading notifications…</p>
  }

  if (error) {
    return <p className="text-sm text-destructive">{error}</p>
  }

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed bg-card">
        <ListEmptyState
          size="md"
          title="No notifications yet"
          description="In-app alerts from the platform, announcements, and other school activity will appear here."
          illustrationSrc="/illustrations/notifications_empty.svg"
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{count} unread</p>
        <Button type="button" variant="outline" size="sm" disabled={count === 0} onClick={() => void markAllNotificationsRead().then(load)}>
          Mark all as read
        </Button>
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
              trailing={
                !item.readAt ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => void markNotificationRead(item.id).then(load)}>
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