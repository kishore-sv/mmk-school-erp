"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { IconEye } from "@tabler/icons-react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Badge } from "@/components/ui/badge"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { cn } from "@/lib/utils"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import {
  downloadPlatformTicketAttachment,
  getPlatformSupportTicket,
  listPlatformSupportTickets,
  listTicketSchools,
  postPlatformTicketMessage,
  updatePlatformTicketStatus,
  type PlatformTicketDetail,
  type PlatformTicketSummary,
  type SupportTicketStatus,
} from "@/lib/support-tickets/api"

const STATUSES: SupportTicketStatus[] = [
  "open",
  "in_progress",
  "waiting_for_school",
  "resolved",
  "closed",
]

function statusLabel(status: SupportTicketStatus) {
  return status.replaceAll("_", " ")
}

function statusBadgeClass(status: SupportTicketStatus) {
  const map: Record<SupportTicketStatus, string> = {
    open: "border-blue-500 bg-blue-500/10 text-blue-800",
    in_progress: "border-amber-500 bg-amber-500/10 text-amber-900",
    waiting_for_school: "border-purple-500 bg-purple-500/10 text-purple-900",
    resolved: "border-green-500 bg-green-500/10 text-green-800",
    closed: "border-neutral-500 bg-neutral-500/10 text-neutral-700",
  }
  return map[status]
}

type TicketMessage = PlatformTicketDetail["messages"][number]

function TicketMessageBubble({
  msg,
  schoolName,
}: {
  msg: TicketMessage
  schoolName?: string | null
}) {
  if (msg.visibility === "internal") {
    return (
      <li className="flex justify-center px-1">
        <div className="border-amber-500/35 bg-amber-500/10 max-w-[92%] rounded-xl border border-dashed px-3 py-2 text-sm">
          <p className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
            Internal note · {formatDisplayDateTime(msg.createdAt)}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words">{msg.message}</p>
        </div>
      </li>
    )
  }

  const fromPlatform = msg.senderRole === "platform_admin"
  const label = fromPlatform ? "Platform" : (schoolName ?? "School")

  return (
    <li className={cn("flex px-1", fromPlatform ? "justify-end" : "justify-start")}>
      <div className={cn("flex max-w-[88%] flex-col gap-1", fromPlatform ? "items-end" : "items-start")}>
        <span className="text-muted-foreground px-1 text-[11px] font-medium">{label}</span>
        <div
          className={cn(
            "rounded-2xl px-3 py-2 text-sm shadow-sm",
            fromPlatform
              ? "bg-primary text-primary-foreground rounded-br-md"
              : "bg-background border-border/60 rounded-bl-md border",
          )}
        >
          <p className="break-words whitespace-pre-wrap">{msg.message}</p>
          <p
            className={cn(
              "mt-1 text-[10px]",
              fromPlatform ? "text-primary-foreground/80 text-right" : "text-muted-foreground",
            )}
          >
            {formatDisplayDateTime(msg.createdAt)}
          </p>
        </div>
      </div>
    </li>
  )
}

export function PlatformSupportTicketsPage() {
  const searchParams = useSearchParams()
  const deepLinkTicket = searchParams.get("ticket")

  const [tickets, setTickets] = useState<PlatformTicketSummary[]>([])
  const [statusCounts, setStatusCounts] = useState<Record<SupportTicketStatus, number>>({
    open: 0,
    in_progress: 0,
    waiting_for_school: 0,
    resolved: 0,
    closed: 0,
  })
  const [pagination, setPagination] = useState({ page: 1, pageSize: 25, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<"all" | SupportTicketStatus>("all")
  const [schoolFilter, setSchoolFilter] = useState<string>("all")
  const [schools, setSchools] = useState<{ id: string; name: string; schoolCode: string }[]>([])
  const [search, setSearch] = useState("")
  const [draftSearch, setDraftSearch] = useState("")
  const [createdFrom, setCreatedFrom] = useState("")
  const [createdTo, setCreatedTo] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<PlatformTicketDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [reply, setReply] = useState("")
  const [replyVisibility, setReplyVisibility] = useState<"public" | "internal">("public")
  const [statusDraft, setStatusDraft] = useState<SupportTicketStatus | "">("")
  const [saving, setSaving] = useState(false)
  const messageThreadRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    void listTicketSchools()
      .then((res) => setSchools(res.schools))
      .catch(() => undefined)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await listPlatformSupportTickets({
        page: String(pagination.page),
        pageSize: String(pagination.pageSize),
        status: statusFilter === "all" ? undefined : statusFilter,
        schoolId: schoolFilter === "all" ? undefined : schoolFilter,
        q: search || undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      })
      setTickets(res.tickets)
      setStatusCounts(res.statusCounts)
      setPagination(res.pagination)
    } catch (caught) {
      notifyApiFailure(caught, "Support tickets could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [createdFrom, createdTo, pagination.page, pagination.pageSize, schoolFilter, search, statusFilter])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (deepLinkTicket) {
      setSelectedId(deepLinkTicket)
    }
  }, [deepLinkTicket])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      setStatusDraft("")
      return
    }
    setDetailLoading(true)
    void getPlatformSupportTicket(selectedId)
      .then((res) => {
        setDetail(res)
        setStatusDraft(res.ticket.status)
      })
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

  async function saveStatus() {
    if (!selectedId || !statusDraft) return
    setSaving(true)
    try {
      const res = await updatePlatformTicketStatus(selectedId, statusDraft)
      setDetail(res)
      notifySuccess("Ticket status updated.")
      void load()
    } catch (caught) {
      notifyApiFailure(caught, "Status could not be updated")
    } finally {
      setSaving(false)
    }
  }

  async function sendReply() {
    if (!selectedId || !reply.trim()) return
    setSaving(true)
    try {
      const res = await postPlatformTicketMessage(selectedId, reply.trim(), replyVisibility)
      setDetail(res)
      setReply("")
      notifySuccess(replyVisibility === "internal" ? "Internal note added." : "Reply sent.")
      void load()
    } catch (caught) {
      notifyApiFailure(caught, "Message could not be saved")
    } finally {
      setSaving(false)
    }
  }

  async function openAttachment() {
    if (!selectedId) return
    try {
      const res = await downloadPlatformTicketAttachment(selectedId)
      window.open(res.url, "_blank", "noopener,noreferrer")
    } catch (caught) {
      notifyApiFailure(caught, "Attachment could not be downloaded")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {STATUSES.map((status) => (
          <Badge key={status} variant="outline" className={statusBadgeClass(status)}>
            {statusLabel(status)}: {statusCounts[status]}
          </Badge>
        ))}
      </div>

      <form className="grid gap-3 lg:grid-cols-2" onSubmit={applySearch}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="platform-ticket-search">Search</Label>
          <Input
            id="platform-ticket-search"
            value={draftSearch}
            onChange={(e) => setDraftSearch(e.target.value)}
            placeholder="Ticket ID, school, or subject"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label>School</Label>
          <Select
            value={schoolFilter}
            onValueChange={(value) => {
              setSchoolFilter(value ?? "all")
              setPagination((p) => ({ ...p, page: 1 }))
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All schools" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All schools</SelectItem>
              {schools.map((school) => (
                <SelectItem key={school.id} value={school.id}>
                  {school.name} ({school.schoolCode})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label>Status</Label>
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value as typeof statusFilter)
              setPagination((p) => ({ ...p, page: 1 }))
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {statusLabel(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="created-from">Created from</Label>
            <Input
              id="created-from"
              type="date"
              value={createdFrom}
              onChange={(e) => {
                setCreatedFrom(e.target.value)
                setPagination((p) => ({ ...p, page: 1 }))
              }}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="created-to">Created to</Label>
            <Input
              id="created-to"
              type="date"
              value={createdTo}
              onChange={(e) => {
                setCreatedTo(e.target.value)
                setPagination((p) => ({ ...p, page: 1 }))
              }}
            />
          </div>
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={loading}>
            Apply filters
          </Button>
        </div>
      </form>

      {loading && tickets.length === 0 ? (
        <p className="text-muted-foreground text-sm">Loading tickets…</p>
      ) : tickets.length === 0 ? (
        <ListEmptyState title="No support tickets" description="Tickets from school administrators appear here." />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket ID</TableHead>
                <TableHead>School</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Submitted by</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[80px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.ticketNumber}</TableCell>
                  <TableCell>
                    <div className="font-medium">{row.schoolName}</div>
                    <div className="text-muted-foreground text-xs">{row.schoolCode}</div>
                  </TableCell>
                  <TableCell className="max-w-[14rem] truncate">{row.subject}</TableCell>
                  <TableCell className="text-sm">
                    {row.submittedByName}
                    <div className="text-muted-foreground text-xs">{row.submittedByEmail}</div>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatDisplayDateTime(row.createdAt)}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatDisplayDateTime(row.updatedAt)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusBadgeClass(row.status)}>
                      {statusLabel(row.status)}
                    </Badge>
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
      )}

      {pagination.totalPages > 1 ? (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#"
                aria-disabled={pagination.page <= 1 || loading}
                className={pagination.page <= 1 || loading ? "pointer-events-none opacity-50" : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  if (pagination.page > 1 && !loading) {
                    setPagination((p) => ({ ...p, page: p.page - 1 }))
                  }
                }}
              />
            </PaginationItem>
            <PaginationItem>
              <span className="text-muted-foreground px-2 text-sm">
                Page {pagination.page} of {pagination.totalPages}
              </span>
            </PaginationItem>
            <PaginationItem>
              <PaginationNext
                href="#"
                aria-disabled={pagination.page >= pagination.totalPages || loading}
                className={
                  pagination.page >= pagination.totalPages || loading ? "pointer-events-none opacity-50" : undefined
                }
                onClick={(event) => {
                  event.preventDefault()
                  if (pagination.page < pagination.totalPages && !loading) {
                    setPagination((p) => ({ ...p, page: p.page + 1 }))
                  }
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}

      <Sheet open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5 pr-12">
            <SheetTitle>{detail?.ticket.ticketNumber ?? "Ticket"}</SheetTitle>
            <SheetDescription>Review school-submitted issues and update status.</SheetDescription>
          </SheetHeader>
          {detailLoading || !detail ? (
            <p className="text-muted-foreground px-6 py-5 text-sm">Loading…</p>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="border-b flex max-h-[min(38vh,14rem)] shrink-0 flex-col gap-4 overflow-y-auto px-6 py-5">
                {detail.school ? (
                  <div className="text-sm">
                    <p className="font-medium">{detail.school.name}</p>
                    <p className="text-muted-foreground">Code: {detail.school.schoolCode}</p>
                    {detail.school.email ? <p>{detail.school.email}</p> : null}
                    {detail.school.phone ? <p>{detail.school.phone}</p> : null}
                  </div>
                ) : null}
                <div>
                  <h3 className="font-medium">{detail.ticket.subject}</h3>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Submitted {formatDisplayDateTime(detail.ticket.createdAt)}
                    {detail.submittedBy
                      ? ` by ${detail.submittedBy.name} (${detail.submittedBy.email})`
                      : ""}
                  </p>
                  <p className="mt-2 text-sm whitespace-pre-wrap">{detail.ticket.description}</p>
                </div>
                {detail.attachment ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => void openAttachment()}>
                    Download attachment ({detail.attachment.originalFilename})
                  </Button>
                ) : null}
                <section>
                  <h4 className="mb-2 text-sm font-medium">Status</h4>
                  <div className="flex flex-wrap items-end gap-2">
                    <Select
                      value={statusDraft}
                      onValueChange={(value) => setStatusDraft(value as SupportTicketStatus)}
                    >
                      <SelectTrigger className="w-[12rem]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((status) => (
                          <SelectItem key={status} value={status}>
                            {statusLabel(status)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="button" size="sm" disabled={saving} onClick={() => void saveStatus()}>
                      Save status
                    </Button>
                  </div>
                </section>
              </div>

              <section className="flex min-h-0 flex-1 flex-col">
                <div className="shrink-0 px-6 pt-4 pb-2">
                  <h4 className="text-sm font-medium">Messages</h4>
                </div>
                <ul
                  ref={messageThreadRef}
                  className="bg-muted/25 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3"
                >
                  {detail.messages.length === 0 ? (
                    <li className="text-muted-foreground flex flex-1 items-center justify-center text-center text-sm">
                      No messages yet. Send a public reply or add an internal note below.
                    </li>
                  ) : (
                    detail.messages.map((msg) => (
                      <TicketMessageBubble key={msg.id} msg={msg} schoolName={detail.school?.name} />
                    ))
                  )}
                </ul>
                <div className="bg-background shrink-0 space-y-2 border-t px-6 py-4">
                  <Tabs
                    value={replyVisibility}
                    onValueChange={(v) => setReplyVisibility(v as "public" | "internal")}
                  >
                    <TabsList>
                      <TabsTrigger value="public">Public reply</TabsTrigger>
                      <TabsTrigger value="internal">Internal note</TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <Textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={
                      replyVisibility === "internal"
                        ? "Note visible only to platform admins"
                        : "Reply visible to the school"
                    }
                    rows={3}
                  />
                  <div className="flex justify-end">
                    <Button type="button" size="sm" disabled={saving} onClick={() => void sendReply()}>
                      {replyVisibility === "internal" ? "Add note" : "Send reply"}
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