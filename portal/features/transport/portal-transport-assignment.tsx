"use client"

import { useCallback, useEffect, useState } from "react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalTransportAssignmentResponse } from "@/features/portal-types"
import { TransportRouteTimeline } from "@/features/transport/transport-route-timeline"
import { TransportVehicleHeader } from "@/features/transport/transport-vehicle-header"
import { portalApi } from "@/lib/api"
import { notifyApiFailure } from "@/lib/notify"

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
    return <PortalEmptyState title="Transport unavailable" description={error} />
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

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My transport</h1>
        <p className="text-muted-foreground text-sm">
          {data.academicYear.name} · {route.routeName} ({route.routeCode})
        </p>
      </div>

      <TransportVehicleHeader route={route} />

      <section>
        <h2 className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">Route stops</h2>
        <TransportRouteTimeline
          schedules={route.schedules}
          pickupStop={data.assignment.pickupStop}
          dropStop={data.assignment.dropStop}
          vehicleType={route.vehicle?.vehicleType}
        />
        {data.assignment.remarks ? (
          <p className="text-muted-foreground mt-4 border-t pt-3 text-xs">{data.assignment.remarks}</p>
        ) : null}
      </section>
    </div>
  )
}