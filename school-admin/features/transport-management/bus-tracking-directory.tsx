"use client"

import { useCallback, useEffect, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { TransportRouteTimeline } from "@/features/transport-management/transport-live-timeline"

import type { PaginationMeta } from "./transport-types"

type TripRow = {
  id: string
  scheduleType: string
  tripDate: string
  status: string
  routeName: string | null
  vehicleRegistration: string | null
  lastGpsAt: string | null
  stopEvents: { stopId: string; eventType: string; recordedAt: string }[]
}

type TripDetail = {
  trip: TripRow & {
    latestLocation?: { latitude: number; longitude: number; recordedAt?: string } | null
    vehicleType?: string | null
  }
  stops: {
    id: string
    stopName: string
    sequence: number
    arrivalTimeDisplay?: string
    arrivalTime: string
    latitude?: number | null
    longitude?: number | null
  }[]
}

export function BusTrackingDirectory() {
  const [trips, setTrips] = useState<TripRow[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, pageSize: 25, total: 0, totalPages: 1 })
  const [tripDate, setTripDate] = useState("")
  const [status, setStatus] = useState("")
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<TripDetail | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(pagination.page), pageSize: String(pagination.pageSize) })
      if (tripDate) params.set("tripDate", tripDate)
      if (status) params.set("status", status)
      const data = await api<{ trips: TripRow[]; pagination: PaginationMeta }>(`/transport/tracking/trips?${params}`)
      setTrips(data.trips)
      setPagination(data.pagination)
    } finally {
      setLoading(false)
    }
  }, [pagination.page, pagination.pageSize, status, tripDate])

  useEffect(() => {
    void load()
  }, [load])

  const openDetail = async (id: string) => {
    setSelectedId(id)
    const data = await api<TripDetail>(`/transport/tracking/trips/${id}`)
    setDetail(data)
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Bus tracking</h1>
        <p className="text-muted-foreground text-sm">Monitor active trips and stop-wise progress for your fleet.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label>Trip date</Label>
          <Input type="date" value={tripDate} onChange={(e) => setTripDate(e.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Status</Label>
          <select
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Any</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="ready">Ready</option>
            <option value="completed">Completed</option>
            <option value="interrupted">Interrupted</option>
          </select>
        </div>
        <div className="flex items-end">
          <Button type="button" variant="outline" onClick={() => void load()}>
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-muted-foreground text-sm">Loading trips…</p>
      ) : trips.length === 0 ? (
        <ListEmptyState title="No trips" description="There are no trips matching your filters." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vehicle</TableHead>
              <TableHead>Route</TableHead>
              <TableHead>Journey</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last GPS</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {trips.map((trip) => (
              <TableRow key={trip.id}>
                <TableCell>{trip.vehicleRegistration ?? "—"}</TableCell>
                <TableCell>{trip.routeName ?? "—"}</TableCell>
                <TableCell>{trip.scheduleType === "morning_pickup" ? "Morning" : "Afternoon"}</TableCell>
                <TableCell>
                  <StatusBadge status={trip.status} />
                </TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  {trip.lastGpsAt ? formatDisplayDateTime(trip.lastGpsAt) : "—"}
                </TableCell>
                <TableCell>
                  <Button type="button" size="sm" variant="ghost" onClick={() => void openDetail(trip.id)}>
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {detail && selectedId ? (
        <div className="border-border rounded-lg border p-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-medium">Trip progress</h2>
            <Button type="button" size="sm" variant="ghost" onClick={() => setDetail(null)}>
              Close
            </Button>
          </div>
          <TransportRouteTimeline
            vehicleType={detail.trip.vehicleType ?? "bus"}
            scheduleType={detail.trip.scheduleType === "afternoon_drop" ? "afternoon_drop" : "morning_pickup"}
            stops={detail.stops.map((s) => ({
              id: s.id,
              stopName: s.stopName,
              sequence: s.sequence,
              arrivalTime: s.arrivalTime,
              arrivalTimeDisplay: s.arrivalTimeDisplay ?? s.arrivalTime,
              latitude: s.latitude,
              longitude: s.longitude,
            }))}
            stopEvents={detail.trip.stopEvents}
            lastGpsAt={detail.trip.lastGpsAt}
            latestLocation={detail.trip.latestLocation ?? null}
          />
        </div>
      ) : null}
    </div>
  )
}