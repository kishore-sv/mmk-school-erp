"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { IconEye } from "@tabler/icons-react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"
import {
  downloadSupportTicketAttachment,
  getSupportTicket,
  listSupportTickets,
  postSupportTicketMessage,
  type SupportTicketDetail,
  type SupportTicketStatus,
  type SupportTicketSummary,
} from "@/lib/support-tickets/api"

import { CreateTicketDialog } from "./create-ticket-dialog"
import { SchoolTicketMessageBubble } from "./ticket-message-bubble"
import { TicketStatusBadge } from "./ticket-status-badge"

const STATUS_FILTER: { value: "all" | SupportTicketStatus; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "waiting_for_school", label: "Waiting for school" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
]

export function SupportTicketsPage() {
  const [tickets, setTickets] = useState<SupportTicketSummary[]>([])
  const [pagination, setPagination] = useState({ page: 1, pageSize: 25, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<"all" | SupportTicketStatus>("all")
  const [search, setSearch] = useState("")
  const [draftSearch, setDraftSearch] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<SupportTicketDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [reply, setReply] = useState("")
  const [replySending, setReplySending] = useState(false)
  const messageThreadRef = useRef<HTMLUListElement>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await listSupportTickets({
        page: pagination.page,
        pageSize: pagination.pageSize,
        status: statusFilter === "all" ? undefined : statusFilter,
        q: search || undefined,
      })
      setTickets(res.tickets)
      setPagination(res.pagination)
    } catch (caught) {
      notifyApiFailure(caught, "Support tickets could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [pagination.page, pagination.pageSize, search, statusFilter])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    setDetailLoading(true)
    void getSupportTicket(selectedId)
      .then(setDetail)
      .catch((caught) => notifyApiFailure(caught, "Ticket could not be loaded"))
      .finally(() => setDetailLoading(false))
  }, [selectedId])

  useEffect(() => {
    const thread = messageThreadRef.current
    if (!thread) {
      return
    }
    thread.scrollTop = thread.scrollHeight
  }, [detail?.messages, selectedId])

  function applySearch(event: React.FormEvent) {
    event.preventDefault()
    setPagination((p) => ({ ...p, page: 1 }))
    setSearch(draftSearch)
  }

  async function sendReply() {
    if (!selectedId || !reply.trim()) return
    setReplySending(true)
    try {
      const updated = await postSupportTicketMessage(selectedId, reply.trim())
      setDetail(updated)
      setReply("")
      void load()
    } catch (caught) {
      notifyApiFailure(caught, "Reply could not be sent")
    } finally {
      setReplySending(false)
    }
  }

  async function openAttachment() {
    if (!selectedId) return
    try {
      const res = await downloadSupportTicketAttachment(selectedId)
      window.open(res.url, "_blank", "noopener,noreferrer")
    } catch (caught) {
      notifyApiFailure(caught, "Attachment could not be downloaded")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" onClick={() => setCreateOpen(true)}>
          Create ticket
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <form className="flex min-w-[12rem] flex-1 flex-col gap-2 sm:max-w-md" onSubmit={applySearch}>
          <Label htmlFor="ticket-search">Search</Label>
          <div className="flex gap-2">
            <Input
              id="ticket-search"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Ticket ID or subject"
            />
            <Button type="submit" variant="secondary" disabled={loading}>
              Search
            </Button>
          </div>
        </form>
        <div className="flex min-w-[10rem] flex-col gap-2">
          <Label htmlFor="ticket-status-filter">Status</Label>
          <select
            id="ticket-status-filter"
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter)
              setPagination((p) => ({ ...p, page: 1 }))
            }}
          >
            {STATUS_FILTER.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && tickets.length === 0 ? (
        <p className="text-muted-foreground text-sm">Loading tickets…</p>
      ) : tickets.length === 0 ? (
        <ListEmptyState
          title="No support tickets yet"
          description="Create a ticket when you need help from the MMK Platform team."
        />
      ) : null}

      {!loading && tickets.length > 0 ? (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket ID</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Last updated</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[80px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.ticketNumber}</TableCell>
                  <TableCell className="max-w-[16rem] truncate font-medium">{row.subject}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatDisplayDateTime(row.createdAt)}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatDisplayDateTime(row.updatedAt)}
                  </TableCell>
                  <TableCell>
                    <TicketStatusBadge status={row.status} />
                  </TableCell>
                  <TableCell>
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => setSelectedId(row.id)}>
                      <IconEye className="size-4" />
                      <span className="sr-only">View ticket</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {pagination.totalPages > 1 ? (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPagination((p) => ({ ...p, page: Math.max(1, p.page - 1) }))}
              />
            </PaginationItem>
            <PaginationItem>
              <span className="text-muted-foreground px-2 text-sm">
                Page {pagination.page} of {pagination.totalPages}
              </span>
            </PaginationItem>
            <PaginationItem>
              <PaginationNext
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() =>
                  setPagination((p) => ({ ...p, page: Math.min(pagination.totalPages, p.page + 1) }))
                }
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}

      <CreateTicketDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(_detail, _ticketNumber) => {
          setPagination((p) => ({ ...p, page: 1 }))
          void load()
        }}
      />

      <Sheet open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <SheetHeader className="shrink-0 border-b px-6 py-5 pr-12">
            <SheetTitle>{detail?.ticket.ticketNumber ?? "Support ticket"}</SheetTitle>
            <SheetDescription>
              {detail ? <TicketStatusBadge status={detail.ticket.status} /> : null}
            </SheetDescription>
          </SheetHeader>
          {detailLoading || !detail ? (
            <p className="text-muted-foreground px-6 py-5 text-sm">Loading…</p>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="border-b flex max-h-[min(38vh,14rem)] shrink-0 flex-col gap-4 overflow-y-auto px-6 py-5">
                <div>
                  <h3 className="font-medium">{detail.ticket.subject}</h3>
                  <p className="text-muted-foreground mt-2 text-sm whitespace-pre-wrap">{detail.ticket.description}</p>
                </div>
                {detail.attachment ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => void openAttachment()}>
                    Download attachment ({detail.attachment.originalFilename})
                  </Button>
                ) : null}
              </div>

              <section className="flex min-h-0 flex-1 flex-col">
                <div className="shrink-0 px-6 pt-4 pb-2">
                  <h4 className="text-sm font-medium">Conversation</h4>
                </div>
                <ul
                  ref={messageThreadRef}
                  className="bg-muted/25 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3"
                >
                  {detail.messages.length === 0 ? (
                    <li className="text-muted-foreground flex flex-1 items-center justify-center text-center text-sm">
                      No replies yet. Send a message to MMK Support below.
                    </li>
                  ) : (
                    detail.messages.map((msg) => <SchoolTicketMessageBubble key={msg.id} msg={msg} />)
                  )}
                </ul>
                <div className="bg-background shrink-0 space-y-2 border-t px-6 py-4">
                  <Textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Add a reply for MMK Support"
                    rows={3}
                  />
                  <div className="flex justify-end">
                    <Button type="button" size="sm" disabled={replySending} onClick={() => void sendReply()}>
                      Send reply
                    </Button>
                  </div>
                </div>
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}