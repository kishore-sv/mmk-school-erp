import { Text, View } from "react-native"

import { formatDisplayDateTime } from "../../lib/format-display-date"
import {
  vehicleTimelineIndex,
  type VehicleLatestLocation,
} from "../../lib/transport-vehicle-timeline-position"
import { type AssignedStopRef, type RouteTimelineStop } from "./transport-route-timeline-utils"
import { RouteTimelineStops } from "./transport-route-timeline"

type Stop = {
  id: string
  stopName: string
  sequence: number
  arrivalTime: string
  arrivalTimeDisplay?: string
  latitude?: number | null
  longitude?: number | null
}

export function TransportLiveTrackingTimeline({
  vehicleType,
  scheduleType,
  stops,
  stopEvents,
  lastGpsAt,
  latestLocation,
  tripStatus,
  pickupStop,
  dropStop,
}: {
  vehicleType: string | null | undefined
  scheduleType: "morning_pickup" | "afternoon_drop"
  stops: Stop[]
  stopEvents: { stopId: string; eventType: string }[]
  lastGpsAt: string | null
  latestLocation?: VehicleLatestLocation | null
  tripStatus?: string | null
  pickupStop: AssignedStopRef
  dropStop: AssignedStopRef
}) {
  const reachedTypes = new Set(["arrived", "departed", "manual"])
  const arrived = new Set(stopEvents.filter((e) => reachedTypes.has(e.eventType)).map((e) => e.stopId))
  const vehicleIndex = vehicleTimelineIndex(stops, stopEvents, latestLocation)
  const trackingLive = tripStatus === "active" || tripStatus === "paused"

  const timelineStops: RouteTimelineStop[] = stops.map((stop) => ({
    id: stop.id,
    sequence: stop.sequence,
    stopName: stop.stopName,
    arrivalTime: stop.arrivalTime,
    arrivalTimeDisplay: stop.arrivalTimeDisplay ?? stop.arrivalTime,
    landmark: null,
  }))

  return (
    <View className="gap-2">
      <Text className="text-muted-foreground text-xs">
        {lastGpsAt
          ? `Last GPS ${formatDisplayDateTime(lastGpsAt)}`
          : trackingLive
            ? "Waiting for live GPS from driver app"
            : "No recent GPS"}
      </Text>
      <RouteTimelineStops
        stops={timelineStops}
        scheduleType={scheduleType}
        pickupStop={scheduleType === "morning_pickup" ? pickupStop : null}
        dropStop={scheduleType === "afternoon_drop" ? dropStop : null}
        vehicleType={vehicleType}
        liveVehicleIndex={vehicleIndex}
        completedStopIds={arrived}
      />
    </View>
  )
}