"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalTransportAssignmentResponse } from "@/features/portal-types"
import { TransportRouteTimeline } from "@/features/transport/transport-route-timeline"
import { TransportTrackingScheduleToggle } from "@/features/transport/transport-tracking-schedule-toggle"
import { TransportVehicleHeader } from "@/features/transport/transport-vehicle-header"
import { useTransportScheduleType } from "@/features/transport/use-transport-schedule-type"
import { portalApi } from "@/lib/api"
import { notifyApiFailure } from "@/lib/notify"

export function PortalTransportAssignmentView() {
  const { scheduleType, setScheduleType } = useTransportScheduleType()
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

  const schedules = data?.assignment?.route.schedules ?? []
  const activeSchedules = useMemo(
    () => schedules.filter((schedule) => schedule.scheduleType === scheduleType),
    [scheduleType, schedules],
  )

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My transport</h1>
        {data?.assignment ? (
          <p className="text-muted-foreground text-sm">
            {data.academicYear.name} · {data.assignment.route.routeName} ({data.assignment.route.routeCode})
          </p>
        ) : null}
      </div>

      <TransportTrackingScheduleToggle scheduleType={scheduleType} onScheduleTypeChange={setScheduleType} />

      {loading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-48 w-full" />
        </div>
      ) : error ? (
        <PortalEmptyState title="Transport unavailable" description={error} />
      ) : !data?.assignment ? (
        <PortalEmptyState
          title="No transport assigned"
          description="No transport route has been assigned to you for this academic year. Please contact your school administration."
        />
      ) : (
        <>
          <TransportVehicleHeader route={data.assignment.route} />

          <section>
            <h2 className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">Route stops</h2>
            {activeSchedules.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No stops are configured for{" "}
                {scheduleType === "morning_pickup" ? "morning pickup" : "afternoon drop"} on this route.
              </p>
            ) : (
              <TransportRouteTimeline
                schedules={activeSchedules}
                pickupStop={data.assignment.pickupStop}
                dropStop={data.assignment.dropStop}
                vehicleType={data.assignment.route.vehicle?.vehicleType}
              />
            )}
            {data.assignment.remarks ? (
              <p className="text-muted-foreground mt-4 border-t pt-3 text-xs">{data.assignment.remarks}</p>
            ) : null}
          </section>
        </>
      )}
    </div>
  )
}