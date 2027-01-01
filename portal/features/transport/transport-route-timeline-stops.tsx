"use client"

import { useMemo } from "react"

import { cn } from "cn"
import { formatTime12h } from "@/lib/time"
import {
  transportRoadIllustrationSrc,
  transportVehicleIllustrationSrc,
} from "@/features/transport/transport-vehicle-illustrations"
import type { AssignedStopRef, RouteTimelineStop } from "@/features/transport/transport-types"
import { displayStopTime, findAssignedStopIndex } from "@/features/transport/transport-route-timeline-utils"
import { vehicleBusPointsDownRoute } from "@/features/transport/transport-vehicle-timeline-position"

const ROW_MIN_HEIGHT = 76
const ROAD_WIDTH = 40
const VEHICLE_ON_ROAD_HEIGHT = 56
const TIMELINE_PAD = 8
const TIME_COL_WIDTH = 72
const ROAD_COL_WIDTH = 48

function roadColumnLeft() {
  return TIMELINE_PAD + TIME_COL_WIDTH + (ROAD_COL_WIDTH - ROAD_WIDTH) / 2
}

function vehicleOnRoadLeft() {
  return TIMELINE_PAD + TIME_COL_WIDTH + ROAD_COL_WIDTH / 2 - VEHICLE_ON_ROAD_HEIGHT / 2
}

function StopMarker({ isPickup, isDrop }: { isPickup: boolean; isDrop: boolean }) {
  if (isPickup) {
    return <span className="border-sky-500 bg-sky-500 size-4 rounded-full border-2 md:size-[1.125rem]" aria-hidden />
  }
  if (isDrop) {
    return (
      <span className="border-emerald-600 bg-emerald-600 size-4 rounded-full border-2 md:size-[1.125rem]" aria-hidden />
    )
  }
  return <span className="border-muted-foreground/50 bg-background size-3.5 rounded-full border-2" aria-hidden />
}

function ScheduleBadge({ children, className }: { children: string; className: string }) {
  return (
    <span
      className={cn(
        "mt-1.5 inline-block rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase md:text-[10px]",
        className,
      )}
    >
      {children}
    </span>
  )
}

export function RouteTimelineStops({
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
  const pickupForSchedule = scheduleType === "morning_pickup" ? pickupStop : null
  const dropForSchedule = scheduleType === "afternoon_drop" ? dropStop : null
  const pickupIndex = findAssignedStopIndex(ordered, pickupForSchedule)
  const dropIndex = findAssignedStopIndex(ordered, dropForSchedule)

  const roadHeight = Math.max(ordered.length * ROW_MIN_HEIGHT, 120)
  const vehicleIndex = pickupIndex ?? dropIndex

  return (
    <div className="border-border bg-card relative mt-3 overflow-hidden rounded-xl border">
      <div className="relative px-2 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={transportRoadIllustrationSrc}
          alt=""
          aria-hidden
          className="pointer-events-none absolute top-2 object-fill md:top-3"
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

            return (
              <li
                key={stop.id ?? `${stop.sequence}-${stop.stopName}`}
                className="grid grid-cols-[4.5rem_3rem_minmax(0,1fr)] items-start gap-0"
                style={{ minHeight: ROW_MIN_HEIGHT }}
              >
                <div className="pr-2 pt-1 md:pt-1.5">
                  <p className="text-xs font-semibold tabular-nums">{formatTime12h(displayStopTime(stop))}</p>
                  {isPickup ? (
                    <ScheduleBadge className="bg-sky-500/15 text-sky-800 dark:text-sky-300">Pickup</ScheduleBadge>
                  ) : null}
                  {isDrop ? (
                    <ScheduleBadge className="bg-emerald-600/15 text-emerald-900 dark:text-emerald-300">
                      Drop
                    </ScheduleBadge>
                  ) : null}
                </div>
                <div className="flex justify-center pt-1.5 md:pt-2">
                  <StopMarker isPickup={isPickup} isDrop={isDrop} />
                </div>
                <div className="min-w-0 pr-2 pt-1 md:pt-1.5">
                  <p className="text-sm leading-snug font-semibold">{stop.stopName}</p>
                  <p className="text-muted-foreground mt-0.5 text-xs md:text-sm">Stop {stop.sequence}</p>
                  {stop.landmark ? <p className="text-muted-foreground mt-1 text-xs">{stop.landmark}</p> : null}
                </div>
              </li>
            )
          })}
        </ol>

        {vehicleIndex !== null ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={transportVehicleIllustrationSrc(vehicleType)}
            alt=""
            aria-hidden
            className={cn(
              "pointer-events-none absolute z-20 object-contain",
              vehicleBusPointsDownRoute(vehicleIndex, ordered.length) && "rotate-180",
            )}
            style={{
              width: VEHICLE_ON_ROAD_HEIGHT,
              height: VEHICLE_ON_ROAD_HEIGHT,
              left: vehicleOnRoadLeft(),
              top: 8 + vehicleIndex * ROW_MIN_HEIGHT + ROW_MIN_HEIGHT / 2 - VEHICLE_ON_ROAD_HEIGHT / 2,
            }}
          />
        ) : null}
      </div>
    </div>
  )
}
