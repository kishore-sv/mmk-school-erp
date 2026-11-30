"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconArrowLeft, IconPaperclip } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  downloadInboxAttachment,
  getInboxAnnouncement,
  inboxUnreadCount,
  listAnnouncementInbox,
  markAllInboxRead,
  markInboxRead,
} from "@/lib/announcements/api"
import type { AnnouncementInboxDto } from "@/lib/announcements/types"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure, notifyError } from "@/lib/notify"
import { RealtimeEvents } from "@/lib/realtime/protocol"
import { getRealtimeSocket } from "@/lib/realtime/socket-client"

function sourceLabel(scope: AnnouncementInboxDto["scope"]) {
  return scope === "platform" ? "Platform" : "School"
}

export function PortalAnnouncementsInbox({ initialAnnouncementId }: { initialAnnouncementId?: string | null }) {
  const [items, setItems] = useState<AnnouncementInboxDto[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState("")
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selected, setSelected] = useState<AnnouncementInboxDto | null>(null)
  const [mobileDetail, setMobileDetail] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const openItem = useCallback(async (inboxId: string) => {
    setSelectedId(inboxId)
    setMobileDetail(true)
    try {
      const { item } = await getInboxAnnouncement(inboxId)
      setSelected(item)
      if (!item.readAt) {
        await markInboxRead(inboxId)
        setItems((prev) =>
          prev.map((row) => (row.id === inboxId ? { ...row, readAt: new Date().toISOString() } : row)),
        )
        setUnread((count) => Math.max(0, count - 1))
      }
    } catch (e) {
      notifyApiFailure(e, "Announcement could not be opened")
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [inbox, count] = await Promise.all([listAnnouncementInbox(), inboxUnreadCount()])
      setItems(inbox.items)
      setNextCursor(inbox.nextCursor)
      setUnread(count.count)
      return inbox.items
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load announcements.")
      return []
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load().then((list) => {
      if (!initialAnnouncementId) {
        return
      }
      const match = list.find((item) => item.announcementId === initialAnnouncementId)
      if (match) {
        void openItem(match.id)
      }
    })
    const socket = getRealtimeSocket()
    const refresh = () => void load()
    socket?.on(RealtimeEvents.announcementNew, refresh)
    socket?.on(RealtimeEvents.announcementUpdated, refresh)
    socket?.on(RealtimeEvents.announcementArchived, refresh)
    window.addEventListener("mmk:announcements-changed", refresh)
    return () => {
      socket?.off(RealtimeEvents.announcementNew, refresh)
      socket?.off(RealtimeEvents.announcementUpdated, refresh)
      socket?.off(RealtimeEvents.announcementArchived, refresh)
      window.removeEventListener("mmk:announcements-changed", refresh)
    }
  }, [initialAnnouncementId, load, openItem])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (unreadOnly && item.readAt) {
        return false
      }
      if (query.trim() && !item.title.toLowerCase().includes(query.trim().toLowerCase())) {
        return false
      }
      return true
    })
  }, [items, query, unreadOnly])

  const download = async (attachmentId: string) => {
    if (!selected) {
      return
    }
    try {
      const link = await downloadInboxAttachment(selected.announcementId, attachmentId)
      window.open(link.url, "_blank", "noopener,noreferrer")
    } catch (e) {
      notifyError("Download failed", e instanceof Error ? e.message : "Try again.")
    }
  }

  return (
    <div className="grid min-h-[60vh] gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <div className={mobileDetail ? "hidden lg:flex lg:flex-col" : "flex flex-col gap-3"}>
        <Input placeholder="Search announcements" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={unreadOnly ? "default" : "outline"} onClick={() => setUnreadOnly((v) => !v)}>
            Unread
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={unread === 0} onClick={() => void markAllInboxRead().then(() => void load())}>
            Mark all read
          </Button>
        </div>
        <p className="text-muted-foreground text-xs">{unread} unread</p>
        {loading ? <Skeleton className="h-32 w-full" /> : null}
        {error ? <p className="text-destructive text-sm">{error}</p> : null}
        {!loading && !error && filtered.length === 0 ? (
          <PortalEmptyState
            title={items.length === 0 ? "No announcements yet" : "No announcements match your search"}
            description={
              items.length === 0
                ? "When your school or platform publishes one, it will show up in this inbox."
                : "Try a different search term or turn off the unread filter."
            }
            illustrationSrc="/illustrations/announcements_inbox_empty.svg"
            className="border-solid"
          />
        ) : null}
        {!loading && filtered.length > 0 ? (
        <ul className="divide-y overflow-y-auto rounded-lg border">
          {filtered.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`w-full px-3 py-3 text-left hover:bg-muted ${selectedId === item.id ? "bg-muted" : ""}`}
                onClick={() => void openItem(item.id)}
              >
                <div className="flex items-center gap-2">
                  {!item.readAt ? <span className="bg-primary size-2 rounded-full" /> : <span className="size-2" />}
                  <span className={`text-sm font-medium ${item.readAt ? "text-muted-foreground" : ""}`}>{item.title}</span>
                  {(item.attachmentCount ?? 0) > 0 ? <IconPaperclip className="text-muted-foreground size-4" /> : null}
                </div>
                <p className="text-muted-foreground mt-1 text-xs">
                  {sourceLabel(item.scope)} · {formatDisplayDateTime(item.publishedAt)}
                </p>
                <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">{item.body}</p>
              </button>
            </li>
          ))}
        </ul>
        ) : null}
        {nextCursor ? (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void listAnnouncementInbox(nextCursor).then((page) => {
                setItems((prev) => [...prev, ...page.items])
                setNextCursor(page.nextCursor)
              })
            }
          >
            Load more
          </Button>
        ) : null}
      </div>
      <div className={`rounded-lg border p-4 ${mobileDetail ? "block" : "hidden lg:block"}`}>
        {mobileDetail ? (
          <Button type="button" variant="ghost" size="sm" className="mb-2 lg:hidden" onClick={() => setMobileDetail(false)}>
            <IconArrowLeft />
            Inbox
          </Button>
        ) : null}
        {selected ? (
          <AnnouncementDetail item={selected} onDownload={(id: string) => void download(id)} />
        ) : (
          <PortalEmptyState
            title="Select an announcement"
            description="Choose one from the list to read the full message here."
            illustrationSrc="/illustrations/announcements_inbox_empty.svg"
            className="border-0 py-8"
          />
        )}
      </div>
    </div>
  )
}

function AnnouncementDetail({
  item,
  onDownload,
}: {
  item: AnnouncementInboxDto
  onDownload: (attachmentId: string) => void
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">{item.scope === "platform" ? "Platform" : "School"}</Badge>
        {!item.readAt ? <Badge>Unread</Badge> : null}
      </div>
      <h1 className="text-xl font-semibold">{item.title}</h1>
      <p className="text-muted-foreground text-sm">{formatDisplayDateTime(item.publishedAt)}</p>
      <h2 className="sr-only">Announcement body</h2>
      <AnnouncementBody body={item.body} />
      {item.attachments?.map((file) => (
        <Button key={file.id} type="button" variant="outline" size="sm" onClick={() => onDownload(file.id)}>
          <IconPaperclip />
          {file.displayName}
        </Button>
      ))}
    </div>
  )
}

function AnnouncementBody({ body }: { body: string }) {
  return <div className="whitespace-pre-wrap text-sm leading-relaxed">{body}</div>
}