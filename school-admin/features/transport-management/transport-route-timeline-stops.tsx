"use client"

import { useMemo } from "react"

import { formatTime12h } from "@/lib/time"
import {
  transportRoadIllustrationSrc,
  transportVehicleIllustrationSrc,
} from "@/features/transport-management/transport-vehicle-illustrations"
import { vehicleBusPointsDownRoute } from "@/features/transport-management/transport-vehicle-timeline-position"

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

function displayStopTime(stop: { arrivalTimeDisplay: string; arrivalTime: string }) {
  return stop.arrivalTimeDisplay?.trim() || stop.arrivalTime
}

function StopMarker() {
  return <span className="border-muted-foreground/50 bg-background size-3.5 rounded-full border-2" aria-hidden />
}

export type AdminRouteTimelineStop = {
  id: string
  sequence: number
  stopName: string
  arrivalTime: string
  arrivalTimeDisplay: string
}

export function TransportRouteTimelineStops({
  stops,
  vehicleType,
  liveVehicleIndex = null,
  completedStopIds,
}: {
  stops: AdminRouteTimelineStop[]
  vehicleType: string | null | undefined
  liveVehicleIndex?: number | null
  completedStopIds?: Set<string>
}) {
  const ordered = useMemo(() => [...stops].sort((a, b) => a.sequence - b.sequence), [stops])
  const roadHeight = Math.max(ordered.length * ROW_MIN_HEIGHT, 120)

  const busOnRoad =
    liveVehicleIndex != null
      ? {
          index: liveVehicleIndex,
          rotated: vehicleBusPointsDownRoute(liveVehicleIndex, ordered.length),
        }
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
          {ordered.map((stop) => {
            const timeLabel = formatTime12h(displayStopTime(stop))

            return (
              <li
                key={stop.id}
                className="grid grid-cols-[4.5rem_3rem_minmax(0,1fr)] items-start gap-0"
                style={{ minHeight: ROW_MIN_HEIGHT }}
              >
                <div className="pr-2 pt-0.5">
                  <p className="text-xs font-semibold tabular-nums">{timeLabel}</p>
                </div>
                <div className="flex justify-center pt-1">
                  <StopMarker />
                </div>
                <div className="min-w-0 pr-2 pt-0.5">
                  <p className="text-sm leading-snug font-semibold">{stop.stopName}</p>
                  <p className="text-muted-foreground mt-0.5 text-xs">Stop {stop.sequence}</p>
                  {completedStopIds ? (
                    <p className="text-muted-foreground mt-0.5 text-xs capitalize">
                      {completedStopIds.has(stop.id) ? "Completed" : "Upcoming"}
                    </p>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ol>

        {busOnRoad ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={transportVehicleIllustrationSrc(vehicleType)}
            alt=""
            aria-hidden
            className={`pointer-events-none absolute z-20 object-contain ${busOnRoad.rotated ? "rotate-180" : ""}`}
            style={{
              width: 56,
              height: VEHICLE_ON_ROAD_HEIGHT,
              left: vehicleOnRoadLeft(),
              top:
                8 +
                busOnRoad.index * ROW_MIN_HEIGHT +
                ROW_MIN_HEIGHT / 2 -
                VEHICLE_ON_ROAD_HEIGHT / 2,
            }}
          />
        ) : null}
      </div>
    </div>
  )
}