import { useMemo } from "react"
import { Platform, Text, View } from "react-native"
import { Image } from "expo-image"

import {
  TRANSPORT_VEHICLE_ILLUSTRATIONS,
  transportVehicleIllustrationSource,
} from "../../lib/transport-vehicle-illustrations"
import { formatTime12h } from "../../lib/format-time"
import { vehicleBusPointsDownRoute } from "../../lib/transport-vehicle-timeline-position"
import {
  type AssignedStopRef,
  type RouteTimelineStop,
  displayStopTime,
  findAssignedStopIndex,
} from "./transport-route-timeline-utils"

const ROAD_WIDTH = 40
const ROAD_WIDTH_LIVE = 52
const ROW_MIN_HEIGHT = 76
const ROW_MIN_HEIGHT_LIVE = 88
const VEHICLE_ON_ROAD_WIDTH = 52
const VEHICLE_ON_ROAD_HEIGHT = 52
const VEHICLE_ON_ROAD_SIZE_LIVE = 58

/** Shared column metrics so absolute road/bus line up with flex rows. */
const LAYOUT = {
  padH: 12,
  timeWidth: 78,
  roadLaneWidth: 64,
  textPadLeft: 12,
  padTop: 0,
} as const

const LAYOUT_LIVE = {
  padH: 12,
  timeWidth: 84,
  roadLaneWidth: 68,
  textPadLeft: 10,
  padTop: 10,
} as const

function roadAbsoluteLeft(live: boolean) {
  const layout = live ? LAYOUT_LIVE : LAYOUT
  const roadW = live ? ROAD_WIDTH_LIVE : ROAD_WIDTH
  return layout.padH + layout.timeWidth + (layout.roadLaneWidth - roadW) / 2
}

function vehicleAbsoluteLeft(live: boolean) {
  const layout = live ? LAYOUT_LIVE : LAYOUT
  const size = live ? VEHICLE_ON_ROAD_SIZE_LIVE : VEHICLE_ON_ROAD_WIDTH
  return layout.padH + layout.timeWidth + (layout.roadLaneWidth - size) / 2
}

function scheduleTitle(type: "morning_pickup" | "afternoon_drop") {
  return type === "morning_pickup" ? "Morning pickup" : "Afternoon drop"
}

function StopMarker({
  isPickup,
  isDrop,
  live,
  completed,
  isNext,
}: {
  isPickup: boolean
  isDrop: boolean
  live: boolean
  completed: boolean
  isNext: boolean
}) {
  if (isPickup) {
    return <View className="h-4 w-4 rounded-full border-2 border-sky-500 bg-sky-500" />
  }
  if (isDrop) {
    return <View className="h-4 w-4 rounded-full border-2 border-emerald-600 bg-emerald-600" />
  }
  if (!live) {
    return <View className="h-3.5 w-3.5 rounded-full border-2 border-muted-foreground/50 bg-background" />
  }
  if (completed) {
    return <View className="h-4 w-4 rounded-full border-2 border-emerald-600 bg-emerald-600" />
  }
  if (isNext) {
    return <View className="h-4 w-4 rounded-full border-2 border-primary bg-primary" />
  }
  return <View className="h-3.5 w-3.5 rounded-full border-2 border-destructive/80 bg-background" />
}

function StatusBadge({ label, textClassName, bgClassName }: { label: string; textClassName: string; bgClassName: string }) {
  return (
    <View className={`mt-1.5 self-start rounded px-1.5 py-0.5 ${bgClassName}`}>
      <Text className={`text-[9px] font-bold uppercase tracking-wide ${textClassName}`}>{label}</Text>
    </View>
  )
}

export function RouteTimelineStops({
  stops,
  pickupStop,
  dropStop,
  vehicleType,
  scheduleType,
  liveVehicleIndex = null,
  completedStopIds,
}: {
  stops: RouteTimelineStop[]
  pickupStop: AssignedStopRef
  dropStop: AssignedStopRef
  vehicleType: string | null | undefined
  scheduleType: "morning_pickup" | "afternoon_drop"
  liveVehicleIndex?: number | null
  completedStopIds?: Set<string>
}) {
  const ordered = useMemo(() => [...stops].sort((a, b) => a.sequence - b.sequence), [stops])
  const pickupForSchedule = scheduleType === "morning_pickup" ? pickupStop : null
  const dropForSchedule = scheduleType === "afternoon_drop" ? dropStop : null
  const pickupIndex = findAssignedStopIndex(ordered, pickupForSchedule)
  const dropIndex = findAssignedStopIndex(ordered, dropForSchedule)
  const live = completedStopIds != null
  const layout = live ? LAYOUT_LIVE : LAYOUT
  const rowHeight = live ? ROW_MIN_HEIGHT_LIVE : ROW_MIN_HEIGHT
  const vehicleSource = transportVehicleIllustrationSource(vehicleType)
  const roadHeight = Math.max(ordered.length * rowHeight, 120)
  const roadW = live ? ROAD_WIDTH_LIVE : ROAD_WIDTH
  const vehicleSize = live ? VEHICLE_ON_ROAD_SIZE_LIVE : VEHICLE_ON_ROAD_WIDTH

  const nextStopIndex = useMemo(() => {
    if (!live || !completedStopIds) return null
    for (let i = 0; i < ordered.length; i += 1) {
      const id = ordered[i]!.id
      if (id && !completedStopIds.has(id)) {
        return i
      }
    }
    return null
  }, [completedStopIds, live, ordered])

  const vehicleOnStop =
    liveVehicleIndex == null &&
    (scheduleType === "morning_pickup" && pickupForSchedule != null && pickupIndex !== null
      ? {
          index: pickupIndex,
          rotated: vehicleBusPointsDownRoute(pickupIndex, ordered.length),
        }
      : scheduleType === "afternoon_drop" && dropForSchedule != null && dropIndex !== null
        ? {
            index: dropIndex,
            rotated: vehicleBusPointsDownRoute(dropIndex, ordered.length),
          }
        : null)

  const liveBusOnRoad =
    liveVehicleIndex != null
      ? {
          index: liveVehicleIndex,
          rotated: vehicleBusPointsDownRoute(liveVehicleIndex, ordered.length),
        }
      : null

  const busOnRoad = liveBusOnRoad ?? vehicleOnStop

  return (
    <View
      className={`overflow-hidden rounded-2xl border border-border bg-card ${live ? "mt-2 shadow-sm" : "mt-3"}`}
    >
      <View className={`relative ${live ? "py-4" : "py-3"}`}>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: roadAbsoluteLeft(live),
            top: live ? layout.padTop : 8,
            width: roadW,
            height: roadHeight,
            zIndex: 0,
          }}
        >
          <Image
            source={TRANSPORT_VEHICLE_ILLUSTRATIONS.road}
            style={{ width: roadW, height: roadHeight }}
            contentFit="fill"
            accessibilityIgnoresInvertColors
          />
        </View>

        {ordered.map((stop, index) => {
          const isPickup = pickupIndex === index
          const isDrop = dropIndex === index
          const isStudentStop = isPickup || isDrop
          const timeLabel = formatTime12h(displayStopTime(stop))
          const completed = live && stop.id != null && completedStopIds!.has(stop.id)
          const isNext = live && nextStopIndex === index

          return (
            <View
              key={stop.id ?? `${stop.sequence}-${stop.stopName}`}
              className={`flex-row items-start ${isNext ? "bg-primary/5" : ""}`}
              style={{
                minHeight: rowHeight,
                paddingHorizontal: layout.padH,
              }}
            >
              <View style={{ width: layout.timeWidth, paddingRight: 8, paddingTop: 4 }}>
                <Text className="text-xs font-semibold tabular-nums text-foreground">{timeLabel}</Text>
                {isPickup ? (
                  <StatusBadge label="Pickup" bgClassName="bg-sky-500/15" textClassName="text-sky-700 dark:text-sky-300" />
                ) : null}
                {isDrop ? (
                  <StatusBadge
                    label="Drop"
                    bgClassName="bg-emerald-600/15"
                    textClassName="text-emerald-800 dark:text-emerald-300"
                  />
                ) : null}
                {live && !isStudentStop ? (
                  completed ? (
                    <StatusBadge
                      label="Done"
                      bgClassName="bg-emerald-600/15"
                      textClassName="text-emerald-800 dark:text-emerald-300"
                    />
                  ) : isNext ? (
                    <StatusBadge label="Next" bgClassName="bg-primary/15" textClassName="text-primary" />
                  ) : (
                    <StatusBadge label="Pending" bgClassName="bg-muted" textClassName="text-muted-foreground" />
                  )
                ) : null}
              </View>

              <View
                style={{
                  width: layout.roadLaneWidth,
                  alignItems: "center",
                  paddingTop: 6,
                  zIndex: 1,
                }}
              >
                <StopMarker
                  isPickup={isPickup}
                  isDrop={isDrop}
                  live={live}
                  completed={completed}
                  isNext={isNext}
                />
              </View>

              <View
                style={{
                  flex: 1,
                  paddingLeft: layout.textPadLeft,
                  paddingRight: 4,
                  paddingTop: 4,
                  zIndex: 3,
                }}
              >
                <Text className="text-sm font-semibold leading-snug text-foreground">{stop.stopName}</Text>
                <Text className="text-muted-foreground mt-0.5 text-xs">Stop {stop.sequence}</Text>
                {!live && stop.landmark ? (
                  <Text className="text-muted-foreground mt-1 text-xs">{stop.landmark}</Text>
                ) : null}
              </View>
            </View>
          )
        })}

        {busOnRoad ? (
          <View
            pointerEvents="none"
            collapsable={false}
            style={{
              position: "absolute",
              left: vehicleAbsoluteLeft(live),
              top:
                (live ? layout.padTop : 8) +
                busOnRoad.index * rowHeight +
                rowHeight / 2 -
                vehicleSize / 2,
              width: vehicleSize,
              height: vehicleSize,
              zIndex: 20,
              ...(Platform.OS === "android" ? { elevation: 20 } : null),
            }}
          >
            <Image
              source={vehicleSource}
              recyclingKey={`${scheduleType}-vehicle-on-road`}
              style={{
                width: vehicleSize,
                height: vehicleSize,
                transform: busOnRoad.rotated ? [{ rotate: "180deg" }] : undefined,
              }}
              contentFit="contain"
              accessibilityIgnoresInvertColors
            />
          </View>
        ) : null}
      </View>
    </View>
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
    <View className="gap-5">
      {schedules.map((schedule) => (
          <View key={schedule.scheduleType}>
            {schedules.length > 1 ? (
              <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {scheduleTitle(schedule.scheduleType)}
              </Text>
            ) : null}
            <RouteTimelineStops
              stops={schedule.stops}
              scheduleType={schedule.scheduleType}
              pickupStop={schedule.scheduleType === "morning_pickup" ? pickupStop : null}
              dropStop={schedule.scheduleType === "afternoon_drop" ? dropStop : null}
              vehicleType={vehicleType}
            />
          </View>
        ))}
    </View>
  )
}