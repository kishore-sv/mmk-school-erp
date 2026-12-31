import { useMemo } from "react"
import { Platform, Text, View } from "react-native"
import { Image } from "expo-image"

import {
  TRANSPORT_VEHICLE_ILLUSTRATIONS,
  transportVehicleIllustrationSource,
} from "../../lib/transport-vehicle-illustrations"
import { formatTime12h } from "../../lib/format-time"
import {
  type AssignedStopRef,
  type RouteTimelineStop,
  displayStopTime,
  findAssignedStopIndex,
} from "./transport-route-timeline-utils"

const ROAD_WIDTH = 40
const ROW_MIN_HEIGHT = 76
const VEHICLE_ON_ROAD_WIDTH = 52
const VEHICLE_ON_ROAD_HEIGHT = 52

/** Shared column metrics so absolute road/bus line up with flex rows. */
const LAYOUT = {
  padH: 12,
  timeWidth: 78,
  roadLaneWidth: 56,
  textPadLeft: 12,
} as const

function roadAbsoluteLeft() {
  return LAYOUT.padH + LAYOUT.timeWidth + (LAYOUT.roadLaneWidth - ROAD_WIDTH) / 2
}

function vehicleAbsoluteLeft() {
  return LAYOUT.padH + LAYOUT.timeWidth + (LAYOUT.roadLaneWidth - VEHICLE_ON_ROAD_WIDTH) / 2
}

function scheduleTitle(type: "morning_pickup" | "afternoon_drop") {
  return type === "morning_pickup" ? "Morning pickup" : "Afternoon drop"
}

function StopMarker({
  isPickup,
  isDrop,
}: {
  isPickup: boolean
  isDrop: boolean
}) {
  if (isPickup) {
    return <View className="h-4 w-4 rounded-full border-2 border-sky-500 bg-sky-500" />
  }
  if (isDrop) {
    return <View className="h-4 w-4 rounded-full border-2 border-emerald-600 bg-emerald-600" />
  }
  return <View className="h-3.5 w-3.5 rounded-full border-2 border-muted-foreground/50 bg-background" />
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
  const vehicleSource = transportVehicleIllustrationSource(vehicleType)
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
    <View className="mt-3 overflow-hidden rounded-2xl border border-border bg-card">
      <View className="relative py-3">
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: roadAbsoluteLeft(),
            top: 8,
            width: ROAD_WIDTH,
            height: roadHeight,
            zIndex: 0,
          }}
        >
          <Image
            source={TRANSPORT_VEHICLE_ILLUSTRATIONS.road}
            style={{ width: ROAD_WIDTH, height: roadHeight }}
            contentFit="fill"
            accessibilityIgnoresInvertColors
          />
        </View>

        {ordered.map((stop, index) => {
          const isPickup = pickupIndex === index
          const isDrop = dropIndex === index
          const timeLabel = formatTime12h(displayStopTime(stop))

          return (
            <View
              key={`${stop.sequence}-${stop.stopName}`}
              className="flex-row items-start"
              style={{
                minHeight: ROW_MIN_HEIGHT,
                paddingHorizontal: LAYOUT.padH,
              }}
            >
              <View style={{ width: LAYOUT.timeWidth, paddingRight: 8, paddingTop: 2 }}>
                <Text className="text-xs font-semibold tabular-nums text-foreground">{timeLabel}</Text>
                {isPickup ? (
                  <View className="mt-1 self-start rounded-full bg-sky-500/15 px-1.5 py-0.5">
                    <Text className="text-[10px] font-semibold uppercase text-sky-700 dark:text-sky-300">
                      Pickup
                    </Text>
                  </View>
                ) : null}
                {isDrop ? (
                  <View className="mt-1 self-start rounded-full bg-emerald-600/15 px-1.5 py-0.5">
                    <Text className="text-[10px] font-semibold uppercase text-emerald-800 dark:text-emerald-300">
                      Drop
                    </Text>
                  </View>
                ) : null}
              </View>

              <View
                style={{ width: LAYOUT.roadLaneWidth, alignItems: "center", paddingTop: 4, zIndex: 1 }}
              >
                <StopMarker isPickup={isPickup} isDrop={isDrop} />
              </View>

              <View style={{ flex: 1, paddingLeft: LAYOUT.textPadLeft, paddingRight: 4, paddingTop: 2, zIndex: 3 }}>
                <Text className="text-sm font-semibold leading-snug text-foreground">{stop.stopName}</Text>
                <Text className="text-muted-foreground mt-0.5 text-xs">Stop {stop.sequence}</Text>
                {stop.landmark ? (
                  <Text className="text-muted-foreground mt-1 text-xs">{stop.landmark}</Text>
                ) : null}
              </View>
            </View>
          )
        })}

        {vehicleOnStop ? (
          <View
            pointerEvents="none"
            collapsable={false}
            style={{
              position: "absolute",
              left: vehicleAbsoluteLeft(),
              top:
                8 +
                vehicleOnStop.index * ROW_MIN_HEIGHT +
                ROW_MIN_HEIGHT / 2 -
                VEHICLE_ON_ROAD_HEIGHT / 2,
              width: VEHICLE_ON_ROAD_WIDTH,
              height: VEHICLE_ON_ROAD_HEIGHT,
              zIndex: 20,
              ...(Platform.OS === "android" ? { elevation: 20 } : null),
            }}
          >
            <Image
              source={vehicleSource}
              recyclingKey={`${scheduleType}-vehicle-on-road`}
              style={{
                width: VEHICLE_ON_ROAD_WIDTH,
                height: VEHICLE_ON_ROAD_HEIGHT,
                transform: vehicleOnStop.rotated ? [{ rotate: "180deg" }] : undefined,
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
            <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {scheduleTitle(schedule.scheduleType)}
            </Text>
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