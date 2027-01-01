"use client"

import { TransportRouteTimelineStops } from "@/features/transport-management/transport-route-timeline-stops"
import {
  vehicleTimelineIndex,
  type VehicleLatestLocation,
} from "@/features/transport-management/transport-vehicle-timeline-position"
import { formatDisplayDateTime } from "@/lib/format-display-date"

type Stop = {
  id: string
  stopName: string
  sequence: number
  arrivalTime: string
  arrivalTimeDisplay: string
  latitude?: number | null
  longitude?: number | null
}

type StopEvent = { stopId: string; eventType: string; recordedAt: string }

export function TransportRouteTimeline({
  vehicleType,
  scheduleType,
  stops,
  stopEvents,
  lastGpsAt,
  latestLocation,
}: {
  vehicleType: string | null | undefined
  scheduleType: "morning_pickup" | "afternoon_drop"
  stops: Stop[]
  stopEvents: StopEvent[]
  lastGpsAt: string | null
  latestLocation?: VehicleLatestLocation | null
}) {
  const arrived = new Set(stopEvents.filter((e) => e.eventType === "arrived").map((e) => e.stopId))
  const vehicleIndex = vehicleTimelineIndex(stops, stopEvents, latestLocation)

  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-xs">
        {scheduleType === "morning_pickup" ? "Morning pickup" : "Afternoon drop"}
        {lastGpsAt ? ` · Last GPS ${formatDisplayDateTime(lastGpsAt)}` : " · No recent GPS"}
      </p>
      <TransportRouteTimelineStops
        stops={stops.map((s) => ({
          id: s.id,
          sequence: s.sequence,
          stopName: s.stopName,
          arrivalTime: s.arrivalTime,
          arrivalTimeDisplay: s.arrivalTimeDisplay,
        }))}
        vehicleType={vehicleType}
        liveVehicleIndex={vehicleIndex}
        completedStopIds={arrived}
      />
    </div>
  )
}