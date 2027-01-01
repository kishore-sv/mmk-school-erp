"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalTransportAssignmentResponse } from "@/features/portal-types"
import { TransportLiveTimeline } from "@/features/transport/transport-live-timeline"
import { findAssignedStopIndex } from "@/features/transport/transport-route-timeline-utils"
import {
  TrackingBusDriverCard,
  TrackingNextStopCard,
  TrackingProgressCard,
} from "@/features/transport/transport-tracking-cards"
import {
  transportTrackingEmptyStateCopy,
  transportTripShowsFamilyTracking,
  type TransportTrackingScheduleType,
} from "@/features/transport/transport-tracking-copy"
import {
  buildTrackingModel,
  type TrackingStop,
  type TrackingStopEvent,
} from "@/features/transport/transport-tracking-model"
import { TransportTrackingScheduleToggle } from "@/features/transport/transport-tracking-schedule-toggle"
import { useTransportScheduleType } from "@/features/transport/use-transport-schedule-type"
import {
  transportBusNotStartedIllustrationSrc,
  vehicleTypeLabel,
} from "@/features/transport/transport-vehicle-illustrations"
import type { VehicleLatestLocation } from "@/features/transport/transport-vehicle-timeline-position"
import { portalApi } from "@/lib/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { cn } from "cn"

const POLL_INTERVAL_MS = 12_000
const CLOCK_INTERVAL_MS = 30_000
const DEFAULT_TIME_ZONE = "Asia/Kolkata"

type TrackingPayload = {
  timeZone?: string
  assignment: PortalTransportAssignmentResponse
  trip: {
    status: string
    lastGpsAt: string | null
    latestLocation: VehicleLatestLocation | null
    stopEvents: TrackingStopEvent[]
    vehicleType: string | null
    vehicleRegistration: string | null
  } | null
  stops: TrackingStop[]
}

export function PortalTransportTrackingView() {
  const { scheduleType, setScheduleType } = useTransportScheduleType()
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [tracking, setTracking] = useState<TrackingPayload | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const latestRequest = useRef(0)

  const refresh = useCallback(
    async (options?: { silent?: boolean }) => {
      const request = ++latestRequest.current
      if (!options?.silent) {
        setLoading(true)
      }
      try {
        const result = await portalApi<{ tracking: TrackingPayload | null }>(
          `/transport/tracking?scheduleType=${scheduleType}`,
        )
        if (request !== latestRequest.current) return
        setTracking(result.tracking)
        setFailed(false)
      } catch {
        if (request === latestRequest.current && !options?.silent) {
          setFailed(true)
        }
      } finally {
        if (request === latestRequest.current) {
          setNow(Date.now())
          setLoading(false)
        }
      }
    },
    [scheduleType],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), CLOCK_INTERVAL_MS)
    return () => clearInterval(clock)
  }, [])

  const trip = tracking?.trip && transportTripShowsFamilyTracking(tracking.trip.status) ? tracking.trip : null
  const tripActive = trip != null

  useEffect(() => {
    if (!tripActive) {
      return
    }
    const timer = setInterval(() => {
      void refresh({ silent: true })
    }, POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [tripActive, refresh])

  const timeZone = tracking?.timeZone ?? DEFAULT_TIME_ZONE

  return (
    <div className="@container flex flex-col gap-4">
      <TransportTrackingScheduleToggle scheduleType={scheduleType} onScheduleTypeChange={setScheduleType} />

      {loading ? (
        <div className="grid gap-4 @2xl:grid-cols-[minmax(0,68fr)_minmax(0,32fr)]">
          <Skeleton className="h-128 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : failed ? (
        <PortalEmptyState
          title="Tracking could not be loaded"
          description="Check your connection and try again."
          actionLabel="Try again"
          onAction={() => void refresh()}
        />
      ) : !tracking?.assignment.assignment ? (
        <PortalEmptyState
          title="No transport assigned"
          description="Bus tracking appears here once the school assigns a transport route."
        />
      ) : !trip ? (
        <PortalEmptyState
          illustrationSrc={transportBusNotStartedIllustrationSrc}
          illustrationWidth={220}
          illustrationHeight={127}
          title={transportTrackingEmptyStateCopy(scheduleType).title}
          description={transportTrackingEmptyStateCopy(scheduleType).description}
          actionLabel="Refresh"
          onAction={() => void refresh({ silent: true })}
        />
      ) : (
        <TrackingBoard
          trip={trip}
          stops={tracking.stops}
          assignment={tracking.assignment.assignment}
          scheduleType={scheduleType}
          timeZone={timeZone}
          now={now}
        />
      )}
    </div>
  )
}

function TrackingBoard({
  trip,
  stops,
  assignment,
  scheduleType,
  timeZone,
  now,
}: {
  trip: NonNullable<TrackingPayload["trip"]>
  stops: TrackingStop[]
  assignment: NonNullable<PortalTransportAssignmentResponse["assignment"]>
  scheduleType: TransportTrackingScheduleType
  timeZone: string
  now: number
}) {
  const { route } = assignment
  const model = buildTrackingModel({
    stops,
    stopEvents: trip.stopEvents,
    latestLocation: trip.latestLocation,
    lastGpsAt: trip.lastGpsAt,
    timeZone,
    now,
  })

  const morning = scheduleType === "morning_pickup"
  const studentStopIndex = findAssignedStopIndex(
    model.stops.map((stop) => ({
      ...stop,
      arrivalTimeDisplay: stop.arrivalTimeDisplay ?? stop.arrivalTime,
      landmark: null,
    })),
    morning ? assignment.pickupStop : assignment.dropStop,
  )

  const vehicleType = trip.vehicleType ?? route.vehicle?.vehicleType ?? null
  const registrationNumber = trip.vehicleRegistration ?? route.vehicle?.registrationNumber ?? null

  const paused = trip.status === "paused"
  const gpsWarning = paused || model.gpsStale || !model.lastGpsAt
  const gpsText = !model.lastGpsAt
    ? "Waiting for GPS from the driver"
    : model.gpsStale
      ? `GPS signal is old. Last update ${formatDisplayDateTime(model.lastGpsAt)}`
      : `Updated ${formatDisplayDateTime(model.lastGpsAt)}`

  return (
    <div className="grid items-start gap-4 @2xl:grid-cols-[minmax(0,68fr)_minmax(0,32fr)]">
      <section className="bg-card min-w-0 rounded-xl border p-2 @2xl:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-2">
          <h2 className="text-base font-semibold @2xl:text-lg">
            {route.routeName} · {model.stops.length} {model.stops.length === 1 ? "stop" : "stops"}
          </h2>
          <p
            role="status"
            className={cn(
              "flex items-center gap-1.5 text-xs font-medium",
              gpsWarning ? "text-amber-700" : "text-muted-foreground",
            )}
          >
            <span className={cn("size-2 shrink-0 rounded-full", gpsWarning ? "bg-amber-500" : "bg-emerald-600")} />
            {paused ? `Trip paused. ${gpsText}` : gpsText}
          </p>
        </div>

        {model.stops.length === 0 ? (
          <p className="text-muted-foreground px-2 py-8 text-center text-sm">No stops are set up for this journey.</p>
        ) : (
          <>
            {model.vehicleIndex == null ? (
              <p className="text-muted-foreground px-2 pb-2 text-xs">
                Bus position is not available yet. It appears on the road once location data arrives.
              </p>
            ) : null}
            <TransportLiveTimeline
              model={model}
              vehicleType={vehicleType}
              studentStopId={studentStopIndex == null ? null : (model.stops[studentStopIndex]?.id ?? null)}
              studentStopLabel={morning ? "Your pickup" : "Your drop"}
            />
          </>
        )}
      </section>

      <aside className="flex min-w-0 flex-col gap-4 @2xl:sticky @2xl:top-0">
        <div className="hidden @2xl:block">
          <TrackingNextStopCard model={model} />
        </div>
        <TrackingBusDriverCard
          vehicleType={vehicleType}
          vehicleTypeName={vehicleTypeLabel[vehicleType ?? "bus"] ?? "Vehicle"}
          registrationNumber={registrationNumber}
          routeName={route.routeName}
          driverName={route.driverName}
          driverMobile={route.driverMobile}
        />
        <div className="hidden @2xl:block">
          <TrackingProgressCard model={model} />
        </div>
      </aside>
    </div>
  )
}