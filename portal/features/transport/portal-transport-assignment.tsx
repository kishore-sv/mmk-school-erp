"use client"

import { useCallback, useEffect, useState } from "react"
import { IconBus, IconPhone } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalTransportAssignmentResponse } from "@/features/portal-types"
import { portalApi } from "@/lib/api"
import { formatTime12h } from "@/lib/time"
import { notifyApiFailure } from "@/lib/notify"

const vehicleTypeLabel: Record<string, string> = {
  bus: "Bus",
  mini_bus: "Mini bus",
  van: "Van",
  other: "Other",
}

function scheduleSectionTitle(type: "morning_pickup" | "afternoon_drop") {
  return type === "morning_pickup" ? "Morning pickup" : "Afternoon drop"
}

export function PortalTransportAssignmentView() {
  const [data, setData] = useState<PortalTransportAssignmentResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await portalApi<PortalTransportAssignmentResponse>("/transport/assignment")
      setData(result)
    } catch (caught) {
      notifyApiFailure(caught, "Transport information could not be loaded.")
      setError("Transport information could not be loaded.")
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (error) {
    return (
      <PortalEmptyState title="Transport unavailable" description={error} />
    )
  }

  if (!data?.assignment) {
    return (
      <PortalEmptyState
        title="No transport assigned"
        description="No transport route has been assigned to you for this academic year. Please contact your school administration."
      />
    )
  }

  const route = data.assignment.route
  const driverTel = route.driverMobile?.replace(/[^\d+]/g, "")

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My transport</h1>
        <p className="text-muted-foreground text-sm">
          {data.academicYear.name} · {route.routeName} ({route.routeCode})
        </p>
      </div>

      {(data.assignment.pickupStop || data.assignment.dropStop) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.assignment.pickupStop ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Pickup stop</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                <p className="font-medium">{data.assignment.pickupStop.stopName}</p>
                <p className="text-muted-foreground">
                  {formatTime12h(data.assignment.pickupStop.arrivalTimeDisplay || data.assignment.pickupStop.arrivalTime)}
                </p>
              </CardContent>
            </Card>
          ) : null}
          {data.assignment.dropStop ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Drop stop</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                <p className="font-medium">{data.assignment.dropStop.stopName}</p>
                <p className="text-muted-foreground">
                  {formatTime12h(data.assignment.dropStop.arrivalTimeDisplay || data.assignment.dropStop.arrivalTime)}
                </p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <IconBus className="size-5" aria-hidden />
            Route details
          </CardTitle>
          {route.description ? <CardDescription>{route.description}</CardDescription> : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <div className="grid gap-2 rounded-lg border p-3">
            <p>
              <span className="text-muted-foreground">Vehicle:</span>{" "}
              {route.vehicle?.registrationNumber ?? "Not assigned"}
            </p>
            {route.vehicle ? (
              <p className="text-muted-foreground">
                {vehicleTypeLabel[route.vehicle.vehicleType] ?? route.vehicle.vehicleType}
                {route.vehicle.vehicleName ? ` · ${route.vehicle.vehicleName}` : ""}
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
            ) : null}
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
                      </div>
                    </li>
                  ))}
              </ol>
            </section>
          ))}
          {data.assignment.remarks ? (
            <p className="text-muted-foreground border-t pt-3 text-xs">{data.assignment.remarks}</p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}