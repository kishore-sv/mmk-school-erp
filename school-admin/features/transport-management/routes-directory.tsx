"use client"

import { useCallback, useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconPlus } from "@tabler/icons-react"

import {
  emptyRouteForm,
  RouteFormSheet,
  routeDetailToForm,
  type RouteFormState,
} from "./route-form-sheet"
import { formatTransportApiError } from "./transport-api-error"
import type { PaginationMeta, RouteDetail, RouteListItem, VehicleListItem } from "./transport-types"

function scheduleLabel(summary: string) {
  if (summary === "both") return "Morning & afternoon"
  if (summary === "morning") return "Morning"
  if (summary === "afternoon") return "Afternoon"
  return "-"
}

export function RoutesDirectory() {
  const [routes, setRoutes] = useState<RouteListItem[]>([])
  const [vehicles, setVehicles] = useState<VehicleListItem[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, pageSize: 20, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [status, setStatus] = useState("active")
  const [vehicleId, setVehicleId] = useState("")
  const [scheduleType, setScheduleType] = useState("")
  const [page, setPage] = useState(1)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [readOnly, setReadOnly] = useState(false)
  const [formInitial, setFormInitial] = useState<RouteFormState>(emptyRouteForm())
  const [archiveId, setArchiveId] = useState<string | null>(null)
  const [archivePending, setArchivePending] = useState(false)

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, status, vehicleId, scheduleType])

  const loadRoutes = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", "20")
      if (debouncedSearch) params.set("q", debouncedSearch)
      if (status) params.set("status", status)
      if (vehicleId) params.set("vehicleId", vehicleId)
      if (scheduleType) params.set("scheduleType", scheduleType)
      const result = await api<{ routes: RouteListItem[]; pagination: PaginationMeta }>(
        `/transport/routes?${params.toString()}`,
      )
      setRoutes(result.routes)
      setPagination(result.pagination)
    } catch (caught) {
      setLoadError(formatTransportApiError(caught))
      notifyApiFailure(caught, "Routes could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, status, vehicleId, scheduleType])

  useEffect(() => {
    void loadRoutes()
  }, [loadRoutes])

  useEffect(() => {
    void (async () => {
      try {
        const result = await api<{ vehicles: VehicleListItem[] }>("/transport/vehicles?pageSize=100&status=active")
        setVehicles(result.vehicles)
      } catch {
        // filter optional
      }
    })()
  }, [])

  function openCreate() {
    setEditingId(null)
    setReadOnly(false)
    setFormInitial(emptyRouteForm())
    setSheetOpen(true)
  }

  async function openRoute(id: string, mode: "view" | "edit") {
    try {
      const result = await api<{ route: RouteDetail }>(`/transport/routes/${id}`)
      setFormInitial(routeDetailToForm(result.route))
      setEditingId(mode === "edit" ? id : null)
      setReadOnly(mode === "view")
      setSheetOpen(true)
    } catch (caught) {
      notifyApiFailure(caught, "Route could not be loaded")
    }
  }

  async function confirmArchive() {
    if (!archiveId) return
    setArchivePending(true)
    try {
      await api(`/transport/routes/${archiveId}/archive`, { method: "POST", body: "{}" })
      notifySuccess("Route archived")
      setArchiveId(null)
      await loadRoutes()
    } catch (caught) {
      notifyApiFailure(caught, "Route was not archived")
    } finally {
      setArchivePending(false)
    }
  }

  const archiveTarget = routes.find((r) => r.id === archiveId)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Routes</h2>
        <Button type="button" onClick={openCreate}>
          <IconPlus data-icon="inline-start" />
          Create route
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Filter label="Search">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, code, or driver" />
        </Filter>
        <Filter label="Status">
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
        </Filter>
        <Filter label="Vehicle">
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
          >
            <option value="">All vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.registrationNumber}
              </option>
            ))}
          </select>
        </Filter>
        <Filter label="Schedules">
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={scheduleType}
            onChange={(e) => setScheduleType(e.target.value)}
          >
            <option value="">Any</option>
            <option value="both">Morning & afternoon</option>
            <option value="morning_only">Morning only</option>
            <option value="afternoon_only">Afternoon only</option>
          </select>
        </Filter>
      </div>

      {loadError ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p className="text-destructive">{loadError}</p>
          <Button size="sm" variant="outline" onClick={() => void loadRoutes()}>
            Retry
          </Button>
        </div>
      ) : null}

      {loading ? <p className="text-muted-foreground text-sm">Loading routes…</p> : null}

      {!loading && routes.length === 0 ? (
        <ListEmptyState
          title="No routes yet"
          description="Create a route with morning pickup, afternoon drop, or both. Stops and arrival times are configured per schedule."
          illustrationSrc="/illustrations/classes_empty.png"
          size="md"
        />
      ) : null}

      {!loading && routes.length > 0 ? (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Route</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Driver</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead>Stops</TableHead>
                <TableHead>Schedules</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {routes.map((route) => (
                <TableRow key={route.id}>
                  <TableCell>
                    <span className="font-medium">{route.routeName}</span>
                    <span className="text-muted-foreground mt-0.5 block text-xs">{route.routeCode}</span>
                  </TableCell>
                  <TableCell>{route.vehicleRegistration ?? "-"}</TableCell>
                  <TableCell>{route.driverName ?? "-"}</TableCell>
                  <TableCell>{route.driverMobile ?? "-"}</TableCell>
                  <TableCell>{route.stopCount}</TableCell>
                  <TableCell>{scheduleLabel(route.scheduleSummary)}</TableCell>
                  <TableCell>
                    <StatusBadge value={route.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => void openRoute(route.id, "view")}>
                        View
                      </Button>
                      {route.status !== "archived" ? (
                        <>
                          <Button variant="outline" size="sm" onClick={() => void openRoute(route.id, "edit")}>
                            Edit
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setArchiveId(route.id)}>
                            Archive
                          </Button>
                        </>
                      ) : null}
                    </div>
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
                    onClick={(e) => {
                      e.preventDefault()
                      setPage((p) => Math.max(1, p - 1))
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
                    onClick={(e) => {
                      e.preventDefault()
                      setPage((p) => Math.min(pagination.totalPages, p + 1))
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          ) : null}
        </>
      ) : null}

      <RouteFormSheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open)
          if (!open) {
            setEditingId(null)
            setReadOnly(false)
          }
        }}
        editingId={editingId}
        readOnly={readOnly}
        initial={formInitial}
        onSaved={() => {
          notifySuccess(editingId ? "Route updated" : "Route created")
          void loadRoutes()
        }}
      />

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && setArchiveId(null)}
        title="Archive route?"
        description={
          archiveTarget
            ? `${archiveTarget.routeName} (${archiveTarget.routeCode}) will be archived. Historical records are preserved.`
            : "This route will be archived."
        }
        confirmLabel="Archive"
        pending={archivePending}
        onConfirm={confirmArchive}
      />
    </div>
  )
}

function Filter({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  )
}