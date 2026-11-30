"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconBus, IconPhone, IconSearch } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalTransportRouteDetail, PortalTransportRouteListItem } from "@/features/portal-types"
import { portalApi } from "@/lib/api"
import { formatTime12h } from "@/lib/time"
import { notifyApiFailure } from "@/lib/notify"

const vehicleTypeLabel: Record<string, string> = {
  bus: "Bus",
  mini_bus: "Mini bus",
  van: "Van",
  other: "Other",
}

function scheduleLabel(summary: string) {
  if (summary === "both") return "Morning + afternoon"
  if (summary === "morning") return "Morning pickup"
  if (summary === "afternoon") return "Afternoon drop"
  return "No schedule"
}

function scheduleSectionTitle(type: "morning_pickup" | "afternoon_drop") {
  return type === "morning_pickup" ? "Morning pickup" : "Afternoon drop"
}

type PaginationMeta = {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export function PortalTransportRoutesView() {
  const [routes, setRoutes] = useState<PortalTransportRouteListItem[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 12,
    total: 0,
    totalPages: 1,
  })
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [scheduleType, setScheduleType] = useState("")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<PortalTransportRouteDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, scheduleType])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", "12")
      if (debouncedSearch) params.set("q", debouncedSearch)
      if (scheduleType) params.set("scheduleType", scheduleType)
      const result = await portalApi<{ routes: PortalTransportRouteListItem[]; pagination: PaginationMeta }>(
        `/transport/routes?${params.toString()}`,
      )
      setRoutes(result.routes)
      setPagination(result.pagination)
    } catch {
      setError("Routes could not be loaded.")
      setRoutes([])
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, scheduleType])

  useEffect(() => {
    void load()
  }, [load])

  const openDetail = useCallback(async (routeId: string) => {
    setSelectedId(routeId)
    setDetail(null)
    setDetailLoading(true)
    try {
      const result = await portalApi<{ route: PortalTransportRouteDetail }>(`/transport/routes/${routeId}`)
      setDetail(result.route)
    } catch (caught) {
      notifyApiFailure(caught, "Route details could not be loaded")
      setSelectedId(null)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const filterDescription = useMemo(
    () => "View school bus routes, stops, timings and driver information.",
    [],
  )

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Transport routes</h1>
        <p className="text-muted-foreground mt-1 text-sm">{filterDescription}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <FilterField label="Search">
          <div className="relative">
            <IconSearch className="text-muted-foreground absolute top-2.5 left-2.5 size-4" aria-hidden />
            <Input
              className="pl-9"
              placeholder="Route, code, bus, or driver"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </FilterField>
        <FilterField label="Schedule">
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={scheduleType}
            onChange={(e) => setScheduleType(e.target.value)}
          >
            <option value="">All schedules</option>
            <option value="both">Morning & afternoon</option>
            <option value="morning_only">Morning only</option>
            <option value="afternoon_only">Afternoon only</option>
          </select>
        </FilterField>
      </div>

      {error ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-destructive text-sm">{error}</p>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : null}

      {!loading && routes.length === 0 ? (
        <PortalEmptyState
          title="No transport routes are currently available"
          description="When the school configures active bus routes, they will appear here."
        />
      ) : null}

      {!loading && routes.length > 0 ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {routes.map((route) => (
              <Card key={route.id} className="flex flex-col">
                <CardHeader className="gap-1">
                  <CardTitle className="text-base">{route.routeName}</CardTitle>
                  <CardDescription>Route code: {route.routeCode}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3 text-sm">
                  <p>
                    <span className="text-muted-foreground">Bus:</span>{" "}
                    {route.vehicleRegistration ?? "Not assigned"}
                    {route.vehicleType ? (
                      <span className="text-muted-foreground"> · {vehicleTypeLabel[route.vehicleType] ?? route.vehicleType}</span>
                    ) : null}
                  </p>
                  <p>
                    <span className="text-muted-foreground">Driver:</span> {route.driverName ?? "Not provided"}
                  </p>
                  <p className="text-muted-foreground flex items-center gap-2">
                    <IconBus className="size-4" aria-hidden />
                    {route.stopCount} stops · {scheduleLabel(route.scheduleSummary)}
                  </p>
                  <Button className="mt-auto w-full sm:w-auto" variant="outline" onClick={() => void openDetail(route.id)}>
                    View details
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          {pagination.totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-muted-foreground text-sm">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      ) : null}

      <Dialog open={selectedId !== null} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="max-h-[min(90vh,720px)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{detail?.routeName ?? "Route details"}</DialogTitle>
            <DialogDescription>{detail ? `Route code: ${detail.routeCode}` : "Loading route information…"}</DialogDescription>
          </DialogHeader>
          {detailLoading ? <Skeleton className="h-48 w-full" /> : null}
          {detail ? <PortalTransportRouteDetailView route={detail} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function PortalTransportRouteDetailView({ route }: { route: PortalTransportRouteDetail }) {
  const driverTel = route.driverMobile?.replace(/[^\d+]/g, "")

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="grid gap-2 rounded-lg border p-3">
        <p>
          <span className="text-muted-foreground">Vehicle:</span>{" "}
          {route.vehicle?.registrationNumber ?? "Not assigned"}
        </p>
        {route.vehicle ? (
          <p className="text-muted-foreground">
            {vehicleTypeLabel[route.vehicle.vehicleType] ?? route.vehicle.vehicleType}
            {route.vehicle.vehicleName ? ` · ${route.vehicle.vehicleName}` : ""}
            {route.vehicle.seatingCapacity ? ` · ${route.vehicle.seatingCapacity} seats` : ""}
          </p>
        ) : null}
        <p>
          <span className="text-muted-foreground">Driver:</span> {route.driverName ?? "Not provided"}
        </p>
        {route.driverMobile ? (
          <a
            className="text-primary inline-flex items-center gap-2 font-medium"
            href={driverTel ? `tel:${driverTel}` : undefined}
          >
            <IconPhone className="size-4" aria-hidden />
            {route.driverMobile}
          </a>
        ) : (
          <p className="text-muted-foreground">Contact number not available</p>
        )}
      </div>
      {route.schedules.map((schedule) => (
        <section key={schedule.scheduleType} className="flex flex-col gap-2">
          <h3 className="font-semibold">{scheduleSectionTitle(schedule.scheduleType)}</h3>
          <ol className="flex flex-col">
            {[...schedule.stops]
              .sort((a, b) => a.sequence - b.sequence)
              .map((stop, index, ordered) => (
                <li key={stop.sequence} className="flex gap-3">
                  <div className="flex w-8 flex-col items-center pt-0.5">
                    <span className="text-muted-foreground text-xs font-medium tabular-nums">
                      {String(stop.sequence).padStart(2, "0")}
                    </span>
                    {index < ordered.length - 1 ? (
                      <span className="bg-border mt-1 h-full min-h-6 w-px flex-1" aria-hidden />
                    ) : null}
                  </div>
                  <div className="mb-3 flex-1 border-b pb-3 last:border-0">
                    <p className="font-medium">{formatTime12h(stop.arrivalTimeDisplay || stop.arrivalTime)}</p>
                    <p>{stop.stopName}</p>
                    {stop.landmark ? <p className="text-muted-foreground text-xs">{stop.landmark}</p> : null}
                  </div>
                </li>
              ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  )
}