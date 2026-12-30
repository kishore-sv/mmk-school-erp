"use client"

import { usePathname, useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { IconRefresh } from "@tabler/icons-react"

import { NotificationListItem } from "@/components/notifications/notification-list-item"
import { PortalEmptyState } from "@/components/portal-empty-state"
import { Button } from "@/components/ui/button"
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/realtime/notifications-api"
import type { NotificationDto } from "@/lib/realtime/protocol"
import { describePortalError } from "@/lib/describe-portal-error"
import { resolvePortalNotificationHref } from "@/lib/resolve-notification-href"

export function PortalNotificationsInbox() {
  const router = useRouter()
  const pathname = usePathname()
  const [items, setItems] = useState<NotificationDto[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)

  const load = useCallback(async (options?: { background?: boolean }) => {
    if (!options?.background) {
      setLoading(true)
    }
    if (!options?.background) {
      setError(null)
    }
    try {
      const [list, unread] = await Promise.all([fetchNotifications(), fetchUnreadCount()])
      setItems(list.items)
      setCount(unread.count)
      setError(null)
    } catch (e) {
      if (!options?.background) {
        setError(e)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const onChange = () => void load({ background: true })
    const onReconcile = () => void load({ background: true })
    window.addEventListener("mmk:notifications-changed", onChange)
    window.addEventListener("mmk:notifications-reconcile", onReconcile)
    return () => {
      window.removeEventListener("mmk:notifications-changed", onChange)
      window.removeEventListener("mmk:notifications-reconcile", onReconcile)
    }
  }, [load])

  const onOpen = async (item: NotificationDto) => {
    const href = resolvePortalNotificationHref(item, pathname)
    if (!item.readAt) {
      await markNotificationRead(item.id)
    }
    if (href) {
      router.push(href)
      return
    }
    await load({ background: true })
  }

  if (loading && items.length === 0) {
    return <p className="text-muted-foreground text-sm">Loading notifications…</p>
  }

  const inboxActions = (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={count === 0}
        onClick={() => void markAllNotificationsRead().then(() => load({ background: true }))}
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

  if (error && items.length === 0) {
    const copy = describePortalError(error)
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-sm">{count} unread</p>
          {inboxActions}
        </div>
        <PortalEmptyState
          title={copy.title}
          description={copy.description}
          illustrationSrc="/illustrations/error.svg"
          actionLabel="Try again"
          onAction={() => void load()}
        />
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-sm">{count} unread</p>
          {inboxActions}
        </div>
        <PortalEmptyState
          title="No notifications yet"
          description="Alerts from your school-attendance updates, fee reminders, announcements, and more-will appear here."
          illustrationSrc="/illustrations/notifications_empty.svg"
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{count} unread</p>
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
                      void markNotificationRead(item.id).then(() => load({ background: true }))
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