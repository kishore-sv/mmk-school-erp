"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { IconDownload, IconPaperclip, IconRefresh } from "@tabler/icons-react"
import { toast } from "sonner"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { BackendRequiredBanner } from "@/features/admission-management/backend-required-banner"
import { useAdmissionEnquiriesApiAvailability } from "@/features/admission-management/use-admission-api-availability"
import {
  addAdmissionEnquiryNote,
  getAdmissionEnquiry,
  getAdmissionEnquiryAttachmentDownload,
  isAdmissionApiUnavailable,
  listAdmissionEnquiries,
  recordPublicEnquiryFollowUp,
  replyAdmissionEnquiry,
  updateAdmissionEnquiryStatus,
} from "@/lib/admissions/api"
import type {
  AdmissionEnquiryDetail,
  AdmissionEnquiryListItem,
  EnquiryChannel,
  EnquiryStatus,
  PaginationMeta,
} from "@/lib/admissions/types"
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

const WORKSPACE_TABS = [
  "parent_query",
  "public_contact",
  "open",
  "in_progress",
  "waiting_for_parent",
  "resolved",
] as const

type WorkspaceTab = (typeof WORKSPACE_TABS)[number]

function parseWorkspaceTab(value: string | null): WorkspaceTab {
  if (value && WORKSPACE_TABS.includes(value as WorkspaceTab)) {
    return value as WorkspaceTab
  }
  return "parent_query"
}

function channelLabel(channel: EnquiryChannel) {
  return channel === "parent_query" ? "Parent query" : "Public contact"
}

function tabListParams(tab: WorkspaceTab): { channel?: EnquiryChannel; status?: EnquiryStatus } {
  if (tab === "parent_query") {
    return { channel: "parent_query" }
  }
  if (tab === "public_contact") {
    return { channel: "public_contact" }
  }
  return { status: tab }
}

export function EnquiriesManager() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const workspaceTab = parseWorkspaceTab(searchParams.get("tab"))
  const enquiryId = searchParams.get("enquiryId")

  const { state: apiState, refresh: refreshApiProbe } = useAdmissionEnquiriesApiAvailability()
  const apiAvailable = apiState === "available"

  const [items, setItems] = useState<AdmissionEnquiryListItem[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 1,
  })
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [createdFrom, setCreatedFrom] = useState("")
  const [createdTo, setCreatedTo] = useState("")
  const [sortBy, setSortBy] = useState<"updatedAt" | "createdAt" | "subject">("updatedAt")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [loading, setLoading] = useState(false)
  const [detail, setDetail] = useState<AdmissionEnquiryDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(Boolean(enquiryId))
  const [replyText, setReplyText] = useState("")
  const [noteText, setNoteText] = useState("")
  const [followUpText, setFollowUpText] = useState("")
  const [statusDialog, setStatusDialog] = useState<EnquiryStatus | null>(null)
  const [resolveReplyText, setResolveReplyText] = useState("")
  const [actionLoading, setActionLoading] = useState(false)

  const setWorkspaceTab = useCallback(
    (next: WorkspaceTab) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      params.delete("enquiryId")
      router.replace(`/admission-management/enquiries?${params.toString()}`, { scroll: false })
      setPage(1)
    },
    [router, searchParams],
  )

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, statusFilter, createdFrom, createdTo, workspaceTab, sortBy, sortDir])

  useEffect(() => {
    setSheetOpen(Boolean(enquiryId))
  }, [enquiryId])

  const loadList = useCallback(async () => {
    if (!apiAvailable) {
      setItems([])
      return
    }
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", "20")
      params.set("sortBy", sortBy)
      params.set("sortDir", sortDir)
      const tabParams = tabListParams(workspaceTab)
      if (tabParams.channel) {
        params.set("channel", tabParams.channel)
      }
      if (tabParams.status) {
        params.set("status", tabParams.status)
      } else if (statusFilter) {
        params.set("status", statusFilter)
      }
      if (debouncedSearch) {
        params.set("q", debouncedSearch)
      }
      if (createdFrom) {
        params.set("createdFrom", createdFrom)
      }
      if (createdTo) {
        params.set("createdTo", createdTo)
      }
      const response = await listAdmissionEnquiries(params)
      setItems(response.items)
      setPagination(response.pagination)
    } catch (e) {
      notifyApiFailure(e, "Could not load enquiries.")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [
    apiAvailable,
    page,
    debouncedSearch,
    statusFilter,
    createdFrom,
    createdTo,
    workspaceTab,
    sortBy,
    sortDir,
  ])

  useEffect(() => {
    if (apiState !== "loading") {
      void loadList()
    }
  }, [loadList, apiState])

  const loadDetail = useCallback(async () => {
    if (!enquiryId || !apiAvailable) {
      setDetail(null)
      return
    }
    setDetailLoading(true)
    try {
      const data = await getAdmissionEnquiry(enquiryId)
      setDetail(data)
      setFollowUpText(data.followUpOutcome ?? "")
    } catch (e) {
      if (!isAdmissionApiUnavailable(e)) {
        notifyApiFailure(e, "Could not load enquiry.")
      }
      setDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }, [enquiryId, apiAvailable])

  useEffect(() => {
    if (sheetOpen) {
      void loadDetail()
    }
  }, [sheetOpen, loadDetail])

  const openEnquiry = (id: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("enquiryId", id)
    router.replace(`/admission-management/enquiries?${params.toString()}`, { scroll: false })
    setSheetOpen(true)
  }

  async function handleReply() {
    if (!detail || !replyText.trim()) {
      return
    }
    setActionLoading(true)
    try {
      const updated = await replyAdmissionEnquiry(detail.id, { message: replyText.trim() })
      setDetail(updated)
      setReplyText("")
      toast.success("Reply sent to parent.")
      void loadList()
    } catch (e) {
      notifyApiFailure(e, "Could not send reply.")
    } finally {
      setActionLoading(false)
    }
  }

  async function handleStatusChange(status: EnquiryStatus, note?: string) {
    if (!detail) {
      return
    }
    setActionLoading(true)
    try {
      const trimmedNote = note?.trim()
      const updated = await updateAdmissionEnquiryStatus(detail.id, {
        status,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      })
      setDetail(updated)
      setStatusDialog(null)
      setResolveReplyText("")
      toast.success("Status updated.")
      void loadList()
    } catch (e) {
      notifyApiFailure(e, "Could not update status.")
    } finally {
      setActionLoading(false)
    }
  }

  async function handleAddNote() {
    if (!detail || !noteText.trim()) {
      return
    }
    setActionLoading(true)
    try {
      const updated = await addAdmissionEnquiryNote(detail.id, noteText.trim())
      setDetail(updated)
      setNoteText("")
      toast.success("Internal note added.")
    } catch (e) {
      notifyApiFailure(e, "Could not add note.")
    } finally {
      setActionLoading(false)
    }
  }

  async function handleFollowUp() {
    if (!detail || !followUpText.trim()) {
      return
    }
    setActionLoading(true)
    try {
      const updated = await recordPublicEnquiryFollowUp(detail.id, {
        followUpOutcome: followUpText.trim(),
        status: detail.status === "open" ? "in_progress" : detail.status,
      })
      setDetail(updated)
      toast.success("Follow-up recorded.")
      void loadList()
    } catch (e) {
      notifyApiFailure(e, "Could not save follow-up.")
    } finally {
      setActionLoading(false)
    }
  }

  async function downloadAttachment(messageId: string) {
    if (!detail) {
      return
    }
    try {
      const { url } = await getAdmissionEnquiryAttachmentDownload(detail.id, messageId)
      window.open(url, "_blank", "noopener,noreferrer")
    } catch (e) {
      notifyApiFailure(e, "Could not download attachment.")
    }
  }

  const filters = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="space-y-1.5 lg:col-span-2">
        <Label htmlFor="enq-search">Search</Label>
        <Input
          id="enq-search"
          placeholder="Reference, subject, name, email, or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          disabled={!apiAvailable}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="enq-from">Created from</Label>
        <Input
          id="enq-from"
          type="date"
          value={createdFrom}
          onChange={(e) => setCreatedFrom(e.target.value)}
          disabled={!apiAvailable}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="enq-to">Created to</Label>
        <Input
          id="enq-to"
          type="date"
          value={createdTo}
          onChange={(e) => setCreatedTo(e.target.value)}
          disabled={!apiAvailable}
        />
      </div>
      {!["open", "in_progress", "waiting_for_parent", "resolved"].includes(workspaceTab) ? (
        <div className="space-y-1.5">
          <Label htmlFor="enq-status">Status</Label>
          <select
            id="enq-status"
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            disabled={!apiAvailable}
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In progress</option>
            <option value="waiting_for_parent">Waiting for parent</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="enq-sort">Sort</Label>
        <select
          id="enq-sort"
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [by, dir] = e.target.value.split(":") as ["updatedAt" | "createdAt" | "subject", "asc" | "desc"]
            setSortBy(by)
            setSortDir(dir)
          }}
          disabled={!apiAvailable}
        >
          <option value="updatedAt:desc">Last updated (newest)</option>
          <option value="updatedAt:asc">Last updated (oldest)</option>
          <option value="createdAt:desc">Created (newest)</option>
          <option value="createdAt:asc">Created (oldest)</option>
          <option value="subject:asc">Subject (A–Z)</option>
          <option value="subject:desc">Subject (Z–A)</option>
        </select>
      </div>
    </div>
  )

  const listBody =
    apiState === "loading" ? (
      <p className="text-sm text-muted-foreground">Checking enquiry APIs…</p>
    ) : !apiAvailable ? (
      <ListEmptyState
        title="No enquiries to show"
        description="Admission enquiry APIs are not available in this environment."
        size="md"
      />
    ) : loading && items.length === 0 ? (
      <p className="text-sm text-muted-foreground">Loading enquiries…</p>
    ) : items.length === 0 ? (
      <ListEmptyState
        title="No enquiries match these filters"
        description="Parent portal queries and public website contact submissions appear here when submitted."
        size="md"
      />
    ) : (
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reference / subject</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden md:table-cell">Created</TableHead>
              <TableHead className="hidden lg:table-cell">Last activity</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((row) => (
              <TableRow key={row.id} className="cursor-pointer" onClick={() => openEnquiry(row.id)}>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <span className="text-muted-foreground text-xs">{row.referenceNumber}</span>
                    <span className="font-medium">{row.subject}</span>
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge variant="outline" className="text-xs">
                        {channelLabel(row.channel)}
                      </Badge>
                      {row.hasAttachment ? (
                        <Badge variant="secondary" className="text-xs">
                          <IconPaperclip className="size-3" /> Attachment
                        </Badge>
                      ) : null}
                    </div>
                    {row.messagePreview ? (
                      <p className="text-muted-foreground line-clamp-1 text-xs">{row.messagePreview}</p>
                    ) : null}
                    {row.applicationNumber ? (
                      <p className="text-muted-foreground text-xs">Application: {row.applicationNumber}</p>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  {row.contactName}
                  <br />
                  {[row.contactPhone, row.contactEmail].filter(Boolean).join(" · ")}
                </TableCell>
                <TableCell>
                  <StatusBadge value={row.status} />
                </TableCell>
                <TableCell className="hidden md:table-cell text-muted-foreground text-xs">
                  {formatDisplayDate(row.createdAt)}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-muted-foreground text-xs">
                  {formatDisplayDateTime(row.lastReplyAt ?? row.updatedAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    )

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {!apiAvailable && apiState !== "loading" ? <BackendRequiredBanner feature="admission enquiries" /> : null}
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void refreshApiProbe()
            void loadList()
          }}
        >
          <IconRefresh className="size-4" />
          Refresh
        </Button>
      </div>
      <Tabs
        value={workspaceTab}
        onValueChange={(v) => setWorkspaceTab(v as WorkspaceTab)}
        className="min-w-0 gap-4"
      >
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="parent_query">Parent queries</TabsTrigger>
          <TabsTrigger value="public_contact">Public contact</TabsTrigger>
          <TabsTrigger value="open">Open</TabsTrigger>
          <TabsTrigger value="in_progress">In progress</TabsTrigger>
          <TabsTrigger value="waiting_for_parent">Waiting for parent</TabsTrigger>
          <TabsTrigger value="resolved">Resolved</TabsTrigger>
        </TabsList>
        {WORKSPACE_TABS.map((tab) => (
          <TabsContent key={tab} value={tab} className="mt-0 space-y-4">
            {filters}
            {listBody}
            {apiAvailable && pagination.totalPages > 1 ? (
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      disabled={page <= 1 || loading}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    />
                  </PaginationItem>
                  <PaginationItem>
                    <span className="text-muted-foreground px-2 text-sm">
                      Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                    </span>
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext
                      disabled={page >= pagination.totalPages || loading}
                      onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            ) : null}
          </TabsContent>
        ))}
      </Tabs>

      <Sheet
        open={sheetOpen}
        onOpenChange={(next) => {
          setSheetOpen(next)
          if (!next) {
            const params = new URLSearchParams(searchParams.toString())
            params.delete("enquiryId")
            router.replace(`/admission-management/enquiries?${params.toString()}`, { scroll: false })
            setReplyText("")
            setNoteText("")
          }
        }}
      >
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-xl">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Enquiry details</SheetTitle>
            <SheetDescription>
              {detail?.channel === "public_contact"
                ? "Public contact request-not a parent-portal conversation."
                : "Parent query with email notification on admin replies."}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-4 px-6 py-4 text-sm">
            {detailLoading ? <p className="text-muted-foreground">Loading…</p> : null}
            {detail ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge value={detail.status} />
                  <Badge variant="outline">{channelLabel(detail.channel)}</Badge>
                  <Badge variant="secondary">{detail.referenceNumber}</Badge>
                </div>
                <div>
                  <p className="font-medium">{detail.subject}</p>
                  <p className="text-muted-foreground">
                    {detail.contactName} · {[detail.contactPhone, detail.contactEmail].filter(Boolean).join(" · ")}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    Created {formatDisplayDateTime(detail.createdAt)}
                  </p>
                  {detail.applicationId && detail.applicationNumber ? (
                    <p className="mt-1 text-xs">
                      Related application:{" "}
                      <Link
                        href={`/admission-management/applications/${detail.applicationId}`}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        {detail.applicationNumber}
                      </Link>
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2">
                  {detail.status !== "in_progress" && detail.status !== "resolved" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actionLoading}
                      onClick={() => void handleStatusChange("in_progress")}
                    >
                      Mark in progress
                    </Button>
                  ) : null}
                  {detail.channel === "parent_query" && detail.status !== "waiting_for_parent" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actionLoading}
                      onClick={() => void handleStatusChange("waiting_for_parent")}
                    >
                      Waiting for parent
                    </Button>
                  ) : null}
                  {detail.status !== "resolved" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actionLoading}
                      onClick={() => setStatusDialog("resolved")}
                    >
                      Mark resolved
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actionLoading}
                      onClick={() => setStatusDialog("open")}
                    >
                      Reopen
                    </Button>
                  )}
                </div>

                {detail.channel === "parent_query" ? (
                  <div className="space-y-2">
                    <p className="font-medium">Conversation</p>
                    {(detail.messages ?? []).length === 0 ? (
                      <p className="text-muted-foreground">No messages yet.</p>
                    ) : (
                      <ul className="space-y-2">
                        {detail.messages?.map((msg) => (
                          <li key={msg.id} className="rounded-md border p-2">
                            <p className="whitespace-pre-wrap">{msg.body}</p>
                            <p className="text-muted-foreground mt-1 text-xs">
                              {formatDisplayDateTime(msg.createdAt)}
                              {msg.senderLabel ? ` · ${msg.senderLabel}` : ""}
                            </p>
                            {msg.attachment ? (
                              <Button
                                type="button"
                                variant="link"
                                size="sm"
                                className="h-auto px-0"
                                onClick={() => void downloadAttachment(msg.id)}
                              >
                                <IconDownload className="size-3.5" />
                                Download attachment
                              </Button>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                    <Label htmlFor="enq-reply">Reply to parent</Label>
                    <Textarea
                      id="enq-reply"
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      disabled={!apiAvailable || actionLoading || detail.status === "resolved"}
                    />
                    <Button
                      type="button"
                      disabled={!apiAvailable || actionLoading || !replyText.trim() || detail.status === "resolved"}
                      onClick={() => void handleReply()}
                    >
                      Send reply
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="font-medium">Original message</p>
                    {(detail.messages ?? []).map((msg) => (
                      <div key={msg.id} className="rounded-md border p-2">
                        <p className="whitespace-pre-wrap">{msg.body}</p>
                        {msg.attachment ? (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            className="h-auto px-0"
                            onClick={() => void downloadAttachment(msg.id)}
                          >
                            <IconDownload className="size-3.5" />
                            Download attachment
                          </Button>
                        ) : null}
                      </div>
                    ))}
                    <Label htmlFor="enq-follow-up">Follow-up outcome</Label>
                    <Textarea
                      id="enq-follow-up"
                      rows={3}
                      value={followUpText}
                      onChange={(e) => setFollowUpText(e.target.value)}
                      disabled={!apiAvailable || actionLoading}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!apiAvailable || actionLoading || !followUpText.trim()}
                      onClick={() => void handleFollowUp()}
                    >
                      Save follow-up
                    </Button>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="font-medium">Internal notes</p>
                  {(detail.internalNotes ?? []).length === 0 ? (
                    <p className="text-muted-foreground text-xs">No internal notes yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {detail.internalNotes?.map((note) => (
                        <li key={note.id} className="bg-muted/40 rounded-md border p-2 text-xs">
                          <p className="whitespace-pre-wrap">{note.body}</p>
                          <p className="text-muted-foreground mt-1">
                            {formatDisplayDateTime(note.createdAt)} · {note.authorLabel}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Label htmlFor="enq-notes">Add internal note</Label>
                  <Textarea
                    id="enq-notes"
                    rows={2}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    disabled={!apiAvailable || actionLoading}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!apiAvailable || actionLoading || !noteText.trim()}
                    onClick={() => void handleAddNote()}
                  >
                    Add note
                  </Button>
                </div>

                {(detail.statusHistory ?? []).length > 0 ? (
                  <div className="space-y-2">
                    <p className="font-medium">Status history</p>
                    <ul className="text-muted-foreground space-y-1 text-xs">
                      {detail.statusHistory?.map((entry) => (
                        <li key={entry.id}>
                          {formatDisplayDateTime(entry.createdAt)}: {entry.fromStatus ?? "-"} → {entry.toStatus}
                          {entry.note ? ` (${entry.note})` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog
        open={statusDialog !== null}
        onOpenChange={(open) => {
          if (!open) {
            setStatusDialog(null)
            setResolveReplyText("")
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{statusDialog === "resolved" ? "Resolve enquiry?" : "Reopen enquiry?"}</DialogTitle>
            <DialogDescription>
              {statusDialog === "resolved"
                ? "Parents see your reply in the admissions portal and in email. Leave the message blank if you already replied in the conversation."
                : "Reopening may notify the parent when their action is required."}
            </DialogDescription>
          </DialogHeader>
          {statusDialog === "resolved" && detail?.channel === "parent_query" ? (
            <div className="space-y-2">
              <Label htmlFor="enq-resolve-reply">Reply to parent (optional)</Label>
              <Textarea
                id="enq-resolve-reply"
                rows={4}
                value={resolveReplyText}
                onChange={(e) => setResolveReplyText(e.target.value)}
                placeholder="Closing message shown to the parent with the resolved status."
              />
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setStatusDialog(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={actionLoading || !statusDialog}
              onClick={() =>
                statusDialog &&
                void handleStatusChange(
                  statusDialog,
                  statusDialog === "resolved" ? resolveReplyText : undefined,
                )
              }
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}