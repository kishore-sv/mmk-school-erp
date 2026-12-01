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
  reason: string | null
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
    return "-"
  }
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export function PlatformAuditLog() {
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
      notifyApiFailure(caught, "Platform audit history could not be loaded")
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
          <Label htmlFor="platform-audit-search">Search platform audit history</Label>
          <Input
            id="platform-audit-search"
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder="Action, entity type, record id, or reason"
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
              : "School lifecycle changes, sign-ins, and announcements will appear here."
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
                      <div className="flex flex-col">
                        <span>{event.actor.name}</span>
                        <span className="text-muted-foreground text-xs">{event.actor.email}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">System</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(event) => {
                    event.preventDefault()
                    if (page > 1) setPage(page - 1)
                  }}
                  aria-disabled={page <= 1}
                  className={page <= 1 ? "pointer-events-none opacity-50" : undefined}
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
                  onClick={(event) => {
                    event.preventDefault()
                    if (page < pagination.totalPages) setPage(page + 1)
                  }}
                  aria-disabled={page >= pagination.totalPages}
                  className={page >= pagination.totalPages ? "pointer-events-none opacity-50" : undefined}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </>
      )}

      <Sheet open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Audit record</SheetTitle>
            <SheetDescription>
              {selectedEvent ? formatDisplayDateTime(selectedEvent.createdAt) : "Loading…"}
            </SheetDescription>
          </SheetHeader>
          {detailLoading || !selectedEvent ? (
            <p className="text-muted-foreground mt-4 text-sm">Loading record…</p>
          ) : (
            <div className="mt-4 flex flex-col gap-4 text-sm">
              <div>
                <p className="text-muted-foreground text-xs uppercase">Action</p>
                <p className="font-medium">{labelAuditAction(selectedEvent.action)}</p>
                <p className="text-muted-foreground font-mono text-xs">{selectedEvent.action}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs uppercase">Entity</p>
                <p>{labelAuditEntityType(selectedEvent.entityType)}</p>
                {selectedEvent.entityId ? (
                  <p className="font-mono text-xs break-all">{selectedEvent.entityId}</p>
                ) : null}
              </div>
              {selectedEvent.reason ? (
                <div>
                  <p className="text-muted-foreground text-xs uppercase">Reason</p>
                  <p>{selectedEvent.reason}</p>
                </div>
              ) : null}
              <div>
                <p className="text-muted-foreground text-xs uppercase">Before</p>
                <pre className="bg-muted mt-1 max-h-48 overflow-auto rounded-md p-3 font-mono text-xs">
                  {formatJson(selectedEvent.beforeData)}
                </pre>
              </div>
              <div>
                <p className="text-muted-foreground text-xs uppercase">After</p>
                <pre className="bg-muted mt-1 max-h-48 overflow-auto rounded-md p-3 font-mono text-xs">
                  {formatJson(selectedEvent.afterData)}
                </pre>
              </div>
              {selectedEvent.correlationId ? (
                <div>
                  <p className="text-muted-foreground text-xs uppercase">Correlation</p>
                  <p className="font-mono text-xs">{selectedEvent.correlationId}</p>
                </div>
              ) : null}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}