"use client"

import { useCallback, useEffect, useState } from "react"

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
import { api } from "@/lib/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

import { labelAuditAction, labelAuditEntityType } from "./audit-action-labels"

type AuditEvent = {
  id: string
  action: string
  entityType: string
  entityId: string | null
  beforeData: unknown
  afterData: unknown
  ipAddress: string | null
  userAgent: string | null
  correlationId: string | null
  createdAt: string
  actor: { id: string; name: string; email: string } | null
}

type PaginationMeta = {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

function formatJson(value: unknown): string {
  if (value === null || value === undefined) {
    return "—"
  }
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export function AuditLog() {
  const [events, setEvents] = useState<AuditEvent[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 1,
  })
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [draftSearch, setDraftSearch] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pagination.pageSize),
      })
      if (search.trim()) {
        params.set("q", search.trim())
      }
      const result = await api<{ events: AuditEvent[]; pagination: PaginationMeta }>(
        `/audit-events?${params.toString()}`,
      )
      setEvents(result.events)
      setPagination(result.pagination)
    } catch (caught) {
      notifyApiFailure(caught, "Audit history could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [page, pagination.pageSize, search])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!selectedId) {
      setSelectedEvent(null)
      return
    }
    const cached = events.find((event) => event.id === selectedId)
    if (cached) {
      setSelectedEvent(cached)
      return
    }
    setDetailLoading(true)
    void api<{ event: AuditEvent }>(`/audit-events/${selectedId}`)
      .then((result) => setSelectedEvent(result.event))
      .catch((caught) => notifyApiFailure(caught, "The audit record could not be loaded"))
      .finally(() => setDetailLoading(false))
  }, [events, selectedId])

  function applySearch(event: React.FormEvent) {
    event.preventDefault()
    setPage(1)
    setSearch(draftSearch)
  }

  return (
    <div className="flex flex-col gap-4">
      <form className="flex max-w-xl flex-col gap-2 sm:flex-row sm:items-end" onSubmit={applySearch}>
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="audit-search">Search audit history</Label>
          <Input
            id="audit-search"
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder="Action, entity type, or record id"
          />
        </div>
        <Button type="submit" disabled={loading}>
          Search
        </Button>
      </form>

      {loading && events.length === 0 ? (
        <p className="text-muted-foreground text-sm">Loading audit history…</p>
      ) : events.length === 0 ? (
        <ListEmptyState
          title="No audit records yet"
          description={
            search.trim()
              ? "No records match this search."
              : "Significant data and account actions for this school will appear here."
          }
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Administrator</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((event) => (
                <TableRow
                  key={event.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedId(event.id)}
                >
                  <TableCell className="text-sm whitespace-nowrap">
                    {formatDisplayDateTime(event.createdAt)}
                  </TableCell>
                  <TableCell>
                    <span className="font-medium">{labelAuditAction(event.action)}</span>
                    <p className="text-muted-foreground font-mono text-xs">{event.action}</p>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{labelAuditEntityType(event.entityType)}</span>
                    {event.entityId ? (
                      <p className="text-muted-foreground font-mono text-xs break-all">{event.entityId}</p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-sm">
                    {event.actor ? (
                      <ActorCell actor={event.actor} />
                    ) : (
                      <span className="text-muted-foreground">System</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {pagination.totalPages > 1 ? (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    onClick={(clickEvent) => {
                      clickEvent.preventDefault()
                      setPage((current) => Math.max(1, current - 1))
                    }}
                    aria-disabled={page <= 1 || loading}
                  />
                </PaginationItem>
                <PaginationItem>
                  <span className="text-muted-foreground px-2 text-sm">
                    Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
                  </span>
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    onClick={(clickEvent) => {
                      clickEvent.preventDefault()
                      setPage((current) => Math.min(pagination.totalPages, current + 1))
                    }}
                    aria-disabled={page >= pagination.totalPages || loading}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          ) : null}
        </>
      )}

      <Sheet open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-lg">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Audit record</SheetTitle>
            <SheetDescription>
              {selectedEvent ? formatDisplayDateTime(selectedEvent.createdAt) : "Review what changed."}
            </SheetDescription>
          </SheetHeader>
          <div className="px-6 py-6">
            {detailLoading || !selectedEvent ? (
              <p className="text-muted-foreground text-sm">Loading record…</p>
            ) : (
              <AuditRecordDetail event={selectedEvent} />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function ActorCell({ actor }: { actor: NonNullable<AuditEvent["actor"]> }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span>{actor.name}</span>
      <span className="text-muted-foreground text-xs">{actor.email}</span>
    </div>
  )
}

function AuditRecordDetail({ event }: { event: AuditEvent }) {
  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="grid gap-2">
        <DetailRow label="Action" value={labelAuditAction(event.action)} />
        <DetailRow label="Action code" value={event.action} mono />
        <DetailRow label="Entity" value={labelAuditEntityType(event.entityType)} />
        <DetailRow label="Entity id" value={event.entityId ?? "—"} mono />
        <DetailRow label="Administrator" value={event.actor ? `${event.actor.name} (${event.actor.email})` : "System"} />
        <DetailRow label="IP address" value={event.ipAddress ?? "—"} />
        <DetailRow label="User agent" value={event.userAgent ?? "—"} />
        <DetailRow label="Request id" value={event.correlationId ?? "—"} mono />
      </div>
      <div className="flex flex-col gap-2">
        <p className="font-medium">Before</p>
        <pre className="bg-muted max-h-48 overflow-auto rounded-md p-3 font-mono text-xs">{formatJson(event.beforeData)}</pre>
      </div>
      <div className="flex flex-col gap-2">
        <p className="font-medium">After</p>
        <pre className="bg-muted max-h-48 overflow-auto rounded-md p-3 font-mono text-xs">{formatJson(event.afterData)}</pre>
      </div>
    </div>
  )
}

function DetailRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className={mono ? "font-mono text-xs break-all" : undefined}>{value}</span>
    </div>
  )
}