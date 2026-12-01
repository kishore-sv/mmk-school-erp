"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconArrowLeft, IconPaperclip, IconRefresh } from "@tabler/icons-react"

import { AnnouncementMessageDetail } from "@/components/announcements/announcement-message-detail"
import { PortalEmptyState } from "@/components/portal-empty-state"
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
      await markInboxRead(inboxId)
      window.dispatchEvent(new CustomEvent("mmk:notifications-changed"))
      if (!item.readAt) {
        setItems((prev) =>
          prev.map((row) => (row.id === inboxId ? { ...row, readAt: new Date().toISOString() } : row)),
        )
        setUnread((count) => Math.max(0, count - 1))
      }
    } catch (e) {
      notifyApiFailure(e, "Announcement could not be opened")
    }
  }, [])

  const load = useCallback(async (options?: { background?: boolean }) => {
    if (!options?.background) {
      setLoading(true)
      setError(null)
    }
    try {
      const [inbox, count] = await Promise.all([listAnnouncementInbox(), inboxUnreadCount()])
      setItems(inbox.items)
      setNextCursor(inbox.nextCursor)
      setUnread(count.count)
      setError(null)
      return inbox.items
    } catch (e) {
      if (!options?.background) {
        setError(e instanceof Error ? e.message : "Could not load announcements.")
        return []
      }
      return undefined
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load().then((list) => {
      if (!list?.length || !initialAnnouncementId) {
        return
      }
      const match = list.find((item) => item.announcementId === initialAnnouncementId)
      if (match) {
        void openItem(match.id)
      }
    })
    const onAnnouncementsChanged = () => void load({ background: true })
    const onAnnouncementsReconcile = () => void load({ background: true })
    window.addEventListener("mmk:announcements-changed", onAnnouncementsChanged)
    window.addEventListener("mmk:announcements-reconcile", onAnnouncementsReconcile)
    return () => {
      window.removeEventListener("mmk:announcements-changed", onAnnouncementsChanged)
      window.removeEventListener("mmk:announcements-reconcile", onAnnouncementsReconcile)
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
    <div className="grid min-h-[min(24rem,55vh)] gap-4 overflow-hidden lg:h-[calc(100dvh-13rem)] lg:min-h-[20rem] lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div
        className={
          mobileDetail
            ? "hidden min-h-0 flex-col gap-3 overflow-hidden lg:flex"
            : "flex min-h-0 flex-col gap-3 overflow-hidden"
        }
      >
        <div className="shrink-0 space-y-3">
          <Input placeholder="Search announcements" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={unreadOnly ? "default" : "outline"} onClick={() => setUnreadOnly((v) => !v)}>
              Unread
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={unread === 0}
              onClick={() =>
                void markAllInboxRead().then(() => {
                  window.dispatchEvent(new CustomEvent("mmk:notifications-changed"))
                  void load()
                })
              }
            >
              Mark all read
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-8"
              aria-label="Refresh announcements"
              disabled={loading}
              onClick={() => void load()}
            >
              <IconRefresh className="size-4" />
            </Button>
          </div>
          <p className="text-muted-foreground text-xs">{unread} unread</p>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain">
          {loading ? <Skeleton className="h-32 w-full shrink-0" /> : null}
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
            <ul className="divide-y rounded-lg border">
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
                      {item.fromName ?? (item.scope === "platform" ? "MMK Platform" : "School")} ·{" "}
                      {formatDisplayDateTime(item.publishedAt)}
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
              className="w-full"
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
      </div>
      <div
        className={`min-h-0 overflow-y-auto overscroll-contain rounded-lg border p-4 ${mobileDetail ? "block" : "hidden lg:block"}`}
      >
        {mobileDetail ? (
          <Button type="button" variant="ghost" size="sm" className="mb-2 lg:hidden" onClick={() => setMobileDetail(false)}>
            <IconArrowLeft />
            Inbox
          </Button>
        ) : null}
        {selected ? (
          <AnnouncementMessageDetail item={selected} onDownload={(id: string) => void download(id)} />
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
