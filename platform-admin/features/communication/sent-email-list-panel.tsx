"use client"

import { useCallback, useEffect, useState } from "react"
import { IconFilter, IconPlus, IconSearch } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { EmailDeliveryStatus } from "@/features/communication/email-delivery-status"
import type { EmailSender, SentEmailSummary } from "@/lib/email/api"
import { fetchSenders, fetchSent } from "@/lib/email/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"
import { cn } from "@/lib/utils"

const STATUS_FILTERS = [
  { value: "", label: "All statuses" },
  { value: "queued", label: "Queued" },
  { value: "processing", label: "Processing" },
  { value: "sent", label: "Sent" },
  { value: "delivered", label: "Delivered" },
  { value: "failed", label: "Failed" },
  { value: "bounced", label: "Bounced" },
  { value: "dead", label: "Dead" },
] as const

function recipientLabel(row: SentEmailSummary) {
  const first = row.to[0] ?? ""
  if (row.to.length > 1) {
    return `${first} +${row.to.length - 1}`
  }
  return first || "No recipient"
}

type Props = {
  selectedId: string | null
  onSelect: (id: string) => void
  onCompose: () => void
  refreshToken: number
  className?: string
}

export function SentEmailListPanel({
  selectedId,
  onSelect,
  onCompose,
  refreshToken,
  className,
}: Props) {
  const [emails, setEmails] = useState<SentEmailSummary[]>([])
  const [senders, setSenders] = useState<EmailSender[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState("")
  const [searchDraft, setSearchDraft] = useState("")
  const [senderId, setSenderId] = useState("")
  const [status, setStatus] = useState("")
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)

  useEffect(() => {
    void fetchSenders(true)
      .then((res) => setSenders(res.senders))
      .catch((error) => notifyApiFailure(error, "Could not load senders"))
  }, [])

  const loadPage = useCallback(
    async (pageNum: number, append: boolean) => {
      if (append) {
        setLoadingMore(true)
      } else {
        setLoading(true)
      }
      try {
        const params = new URLSearchParams({ page: String(pageNum), pageSize: "25" })
        if (q.trim()) {
          params.set("q", q.trim())
        }
        if (senderId) {
          params.set("senderId", senderId)
        }
        if (status) {
          params.set("status", status)
        }
        const data = await fetchSent(params)
        setEmails((prev) => (append ? [...prev, ...data.emails] : data.emails))
        setTotalPages(data.pagination.totalPages)
        setTotal(data.pagination.total)
        setPage(pageNum)
      } catch (error) {
        notifyApiFailure(error, "Could not load emails")
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [q, senderId, status],
  )

  useEffect(() => {
    void loadPage(1, false)
  }, [loadPage, refreshToken])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(searchDraft)
      setPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchDraft])

  const activeFilters = (senderId ? 1 : 0) + (status ? 1 : 0)

  return (
    <div className={cn("flex h-full min-h-0 flex-col overflow-hidden border-r bg-muted/20", className)}>
      <div className="shrink-0 space-y-2 border-b p-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Emails</h2>
          <Button type="button" size="sm" onClick={onCompose}>
            <IconPlus className="size-4" />
            Compose
          </Button>
        </div>
        <div className="relative">
          <IconSearch className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Search recipient or subject"
            className="h-9 pl-9"
            aria-label="Search emails"
          />
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button type="button" variant="outline" size="sm" className="h-8 gap-1" />}
            >
              <IconFilter className="size-3.5" />
              Filter
              {activeFilters > 0 ? (
                <span className="bg-primary text-primary-foreground ml-1 rounded-full px-1.5 text-xs">
                  {activeFilters}
                </span>
              ) : null}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Status</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={status || "all"}
                  onValueChange={(value) => {
                    setStatus(value === "all" ? "" : value)
                    setPage(1)
                  }}
                >
                  {STATUS_FILTERS.map((item) => (
                    <DropdownMenuRadioItem key={item.value || "all"} value={item.value || "all"}>
                      {item.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Sender</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={senderId || "all"}
                  onValueChange={(value) => {
                    setSenderId(value === "all" ? "" : value)
                    setPage(1)
                  }}
                >
                  <DropdownMenuRadioItem value="all">All senders</DropdownMenuRadioItem>
                  {senders.map((s) => (
                    <DropdownMenuRadioItem key={s.id} value={s.id}>
                      {s.emailAddress}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="text-muted-foreground ml-auto text-xs tabular-nums">{total} sent</span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {loading ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-[72px] w-full rounded-md" />
            ))}
          </div>
        ) : emails.length === 0 ? (
          <div className="text-muted-foreground flex flex-col items-center justify-center gap-2 px-6 py-16 text-center text-sm">
            <p className="font-medium text-foreground">No sent emails yet</p>
            <p>Messages you send from this centre will appear here.</p>
            <Button type="button" size="sm" variant="outline" className="mt-2" onClick={onCompose}>
              Compose your first email
            </Button>
          </div>
        ) : (
          <ul className="divide-y">
            {emails.map((row) => {
              const selected = row.id === selectedId
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(row.id)}
                    className={cn(
                      "hover:bg-muted/60 w-full px-3 py-2.5 text-left transition-colors",
                      selected && "bg-muted border-l-primary border-l-2",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-medium">{recipientLabel(row)}</span>
                      <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                        {formatDisplayDateTime(row.date)}
                      </span>
                    </div>
                    <p className="truncate text-sm">{row.subject || "(No subject)"}</p>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className="text-muted-foreground truncate text-xs">{row.preview || "—"}</p>
                      <EmailDeliveryStatus status={row.status} compact className="shrink-0" />
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {!loading && page < totalPages ? (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              disabled={loadingMore}
              onClick={() => void loadPage(page + 1, true)}
            >
              {loadingMore ? "Loading…" : "Load more"}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}