"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { IconBell } from "@tabler/icons-react"

import { NotificationListItem } from "@/components/notifications/notification-list-item"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/realtime/notifications-api"
import type { NotificationDto } from "@/lib/realtime/protocol"
import { useCloseOnOutsideClick } from "@/lib/use-close-on-outside-click"
import { useFloatingAnchorPosition } from "@/lib/use-floating-anchor-position"

const NOTIFICATION_PANEL_CLASS =
  "fixed z-[200] w-80 rounded-md border bg-popover p-2 text-popover-foreground shadow-lg ring-1 ring-foreground/10"

function notificationActionHref(item: NotificationDto): string | null {
  const href = item.metadata?.actionHref
  return typeof href === "string" && href.startsWith("/") ? href : null
}

function notificationsPageHref(pathname: string): string {
  const role = pathname.split("/").filter(Boolean)[0]
  if (role === "teacher" || role === "student" || role === "parent") {
    return `/${role}/notifications`
  }
  return "/parent/notifications"
}

export function NotificationBell() {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(0)
  const [items, setItems] = useState<NotificationDto[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const anchorRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelStyle = useFloatingAnchorPosition(open, anchorRef)

  const close = useCallback(() => setOpen(false), [])
  const outsideRefs = useMemo(() => [panelRef], [])
  useCloseOnOutsideClick(anchorRef, open, close, outsideRefs)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [unread, list] = await Promise.all([fetchUnreadCount(), fetchNotifications()])
      setCount(unread.count)
      setItems(list.items)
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
      setOpen(false)
      router.push(href)
      return
    }
    await load()
  }

  const panel =
    open && panelStyle ? (
      <div ref={panelRef} className={NOTIFICATION_PANEL_CLASS} style={panelStyle}>
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-sm font-medium">Notifications</span>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            disabled={count === 0}
            onClick={() => void markAllNotificationsRead().then(() => load())}
          >
            Mark all read
          </Button>
        </div>
        {loading ? <p className="px-2 py-4 text-sm text-muted-foreground">Loading…</p> : null}
        {error ? <p className="px-2 py-4 text-sm text-destructive">{error}</p> : null}
        {!loading && !error && items.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">There are no notifications yet.</p>
        ) : null}
        <ul className="max-h-80 divide-y overflow-y-auto border-t">
          {items.map((item) => (
            <li key={item.id}>
              <NotificationListItem
                compact
                unreadDotSurfaceClass="border-popover"
                title={item.title}
                body={item.body}
                createdAt={item.createdAt}
                readAt={item.readAt}
                type={item.type}
                iconKey={item.iconKey}
                category={item.category}
                onClick={() => void onOpen(item)}
              />
            </li>
          ))}
        </ul>
        <div className="mt-2 border-t pt-2">
          <Button
            variant="link"
            size="sm"
            nativeButton={false}
            render={<Link href={notificationsPageHref(pathname)} onClick={() => setOpen(false)} />}
            className="px-2"
          >
            View all
          </Button>
        </div>
      </div>
    ) : null

  return (
    <div className="relative" ref={anchorRef}>
      <Button
        variant="ghost"
        size="icon"
        type="button"
        onClick={() => {
          setOpen((value) => !value)
          if (!open) {
            void load()
          }
        }}
      >
        <IconBell />
        {count > 0 ? (
          <Badge className="absolute -right-0.5 -top-0.5 min-w-5 justify-center px-1 text-[10px]" variant="destructive">
            {count > 99 ? "99+" : count}
          </Badge>
        ) : null}
        <span className="sr-only">Notifications</span>
      </Button>
      {typeof document !== "undefined" && panel ? createPortal(panel, document.body) : null}
    </div>
  )
}