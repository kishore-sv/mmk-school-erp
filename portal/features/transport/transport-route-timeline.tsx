import { useMemo } from "react"

import { formatTime12h } from "@/lib/time"
import {
  transportRoadIllustrationSrc,
  transportVehicleIllustrationSrc,
} from "@/features/transport/transport-vehicle-illustrations"
import type { AssignedStopRef, RouteTimelineStop } from "@/features/transport/transport-types"
import { displayStopTime, findAssignedStopIndex } from "@/features/transport/transport-route-timeline-utils"

const ROAD_WIDTH = 40
const ROW_MIN_HEIGHT = 76
const VEHICLE_ON_ROAD_HEIGHT = 56
const TIMELINE_PAD = 8
const TIME_COL_WIDTH = 72
const ROAD_COL_WIDTH = 48

function roadColumnLeft() {
  return TIMELINE_PAD + TIME_COL_WIDTH + (ROAD_COL_WIDTH - ROAD_WIDTH) / 2
}

function vehicleOnRoadLeft() {
  return TIMELINE_PAD + TIME_COL_WIDTH + ROAD_COL_WIDTH / 2 - 56 / 2
}

function scheduleSectionTitle(type: "morning_pickup" | "afternoon_drop") {
  return type === "morning_pickup" ? "Morning pickup" : "Afternoon drop"
}

function StopMarker({ isPickup, isDrop }: { isPickup: boolean; isDrop: boolean }) {
  if (isPickup) {
    return <span className="border-sky-500 bg-sky-500 size-4 rounded-full border-2" aria-hidden />
  }
  if (isDrop) {
    return <span className="border-emerald-600 bg-emerald-600 size-4 rounded-full border-2" aria-hidden />
  }
  return <span className="border-muted-foreground/50 bg-background size-3.5 rounded-full border-2" aria-hidden />
}

function RouteTimelineStops({
  stops,
  pickupStop,
  dropStop,
  vehicleType,
  scheduleType,
}: {
  stops: RouteTimelineStop[]
  pickupStop: AssignedStopRef
  dropStop: AssignedStopRef
  vehicleType: string | null | undefined
  scheduleType: "morning_pickup" | "afternoon_drop"
}) {
  const ordered = useMemo(() => [...stops].sort((a, b) => a.sequence - b.sequence), [stops])
  const pickupIndex = findAssignedStopIndex(ordered, pickupStop)
  const dropIndex = findAssignedStopIndex(ordered, dropStop)
  const roadHeight = Math.max(ordered.length * ROW_MIN_HEIGHT, 120)

  const vehicleOnStop =
    scheduleType === "morning_pickup" && pickupStop != null && pickupIndex !== null
      ? {
          index: pickupIndex,
          // Top-down bus SVG faces "up"; rotate to point down-route toward the next stop.
          rotated: pickupIndex < ordered.length - 1,
        }
      : scheduleType === "afternoon_drop" && dropStop != null && dropIndex !== null
        ? { index: dropIndex, rotated: true }
        : null

  return (
    <div className="border-border bg-card relative mt-3 overflow-hidden rounded-xl border">
      <div className="relative px-2 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={transportRoadIllustrationSrc}
          alt=""
          aria-hidden
          className="pointer-events-none absolute top-2 object-fill"
          style={{
            left: roadColumnLeft(),
            width: ROAD_WIDTH,
            height: roadHeight,
          }}
        />

        <ol className="relative z-10 list-none">
          {ordered.map((stop, index) => {
            const isPickup = pickupIndex === index
            const isDrop = dropIndex === index
            const timeLabel = formatTime12h(displayStopTime(stop))

            return (
              <li
                key={`${stop.sequence}-${stop.stopName}`}
                className="grid grid-cols-[4.5rem_3rem_minmax(0,1fr)] items-start gap-0"
                style={{ minHeight: ROW_MIN_HEIGHT }}
              >
                <div className="pr-2 pt-0.5">
                  <p className="text-xs font-semibold tabular-nums">{timeLabel}</p>
                  {isPickup ? (
                    <span className="bg-sky-500/15 text-sky-800 mt-1 inline-block rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                      Pickup
                    </span>
                  ) : null}
                  {isDrop ? (
                    <span className="bg-emerald-600/15 text-emerald-800 mt-1 inline-block rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                      Drop
                    </span>
                  ) : null}
                </div>
                <div className="flex justify-center pt-1">
                  <StopMarker isPickup={isPickup} isDrop={isDrop} />
                </div>
                <div className="min-w-0 pr-2 pt-0.5">
                  <p className="text-sm leading-snug font-semibold">{stop.stopName}</p>
                  <p className="text-muted-foreground mt-0.5 text-xs">Stop {stop.sequence}</p>
                  {stop.landmark ? <p className="text-muted-foreground mt-1 text-xs">{stop.landmark}</p> : null}
                </div>
              </li>
            )
          })}
        </ol>

        {vehicleOnStop ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={transportVehicleIllustrationSrc(vehicleType)}
            alt=""
            aria-hidden
            className={`pointer-events-none absolute z-20 object-contain ${vehicleOnStop.rotated ? "rotate-180" : ""}`}
            style={{
              width: 56,
              height: VEHICLE_ON_ROAD_HEIGHT,
              left: vehicleOnRoadLeft(),
              top:
                8 +
                vehicleOnStop.index * ROW_MIN_HEIGHT +
                ROW_MIN_HEIGHT / 2 -
                VEHICLE_ON_ROAD_HEIGHT / 2,
            }}
          />
        ) : null}
      </div>
    </div>
  )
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