"use client"

import type { AssignedStopRef, RouteTimelineStop } from "@/features/transport/transport-types"
import { RouteTimelineStops } from "@/features/transport/transport-route-timeline-stops"

export { RouteTimelineStops } from "@/features/transport/transport-route-timeline-stops"

function scheduleSectionTitle(type: "morning_pickup" | "afternoon_drop") {
  return type === "morning_pickup" ? "Morning pickup" : "Afternoon drop"
}

export function TransportRouteTimeline({
  schedules,
  pickupStop,
  dropStop,
  vehicleType,
}: {
  schedules: {
    scheduleType: "morning_pickup" | "afternoon_drop"
    stops: RouteTimelineStop[]
  }[]
  pickupStop: AssignedStopRef
  dropStop: AssignedStopRef
  vehicleType: string | null | undefined
}) {
  return (
    <div className="flex flex-col gap-6">
      {schedules.map((schedule) => (
        <section key={schedule.scheduleType}>
          <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
            {scheduleSectionTitle(schedule.scheduleType)}
          </h3>
          <RouteTimelineStops
            stops={schedule.stops}
            scheduleType={schedule.scheduleType}
            pickupStop={schedule.scheduleType === "morning_pickup" ? pickupStop : null}
            dropStop={schedule.scheduleType === "afternoon_drop" ? dropStop : null}
            vehicleType={vehicleType}
          />
        </section>
      ))}
    </div>
  )
}