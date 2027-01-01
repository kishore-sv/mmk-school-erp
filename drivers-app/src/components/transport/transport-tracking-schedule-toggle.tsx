import { useEffect, useState } from "react"
import { Pressable, Text, View } from "react-native"
import { Image } from "expo-image"
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated"

import type { TransportTrackingScheduleType } from "../../lib/transport-tracking-copy"
import { SCHEDULE_JOURNEY_TAB_ICONS } from "../../lib/schedule-journey-tab-icons"

const TAB_ICON_SIZE = 16

const TAB_ACTIVE_BG = "#ffffff"
const TAB_ACTIVE_TEXT = "#0a0a0a"
const TAB_INACTIVE_TEXT = "#737373"
const INDICATOR_MS = 220

const TABS: { label: string; value: TransportTrackingScheduleType }[] = [
  { label: "Morning pickup", value: "morning_pickup" },
  { label: "Afternoon drop", value: "afternoon_drop" },
]

export function TransportTrackingScheduleToggle({
  scheduleType,
  onScheduleTypeChange,
  scrollX,
  pagerPageWidth,
}: {
  scheduleType: TransportTrackingScheduleType
  onScheduleTypeChange: (value: TransportTrackingScheduleType) => void
  scrollX?: SharedValue<number>
  pagerPageWidth?: SharedValue<number>
}) {
  const [trackWidth, setTrackWidth] = useState(0)
  const trackWidthSV = useSharedValue(0)
  const indicatorX = useSharedValue(0)
  const pagerLinked = scrollX != null && pagerPageWidth != null

  useEffect(() => {
    if (pagerLinked || trackWidth <= 0) {
      return
    }
    const index = scheduleType === "morning_pickup" ? 0 : 1
    indicatorX.value = withTiming(index * (trackWidth / 2), {
      duration: INDICATOR_MS,
      easing: Easing.out(Easing.cubic),
    })
  }, [indicatorX, pagerLinked, scheduleType, trackWidth])

  const indicatorStyle = useAnimatedStyle(() => {
    const segment = trackWidthSV.value / 2
    if (segment <= 0) {
      return { transform: [{ translateX: 0 }] }
    }
    if (pagerLinked && pagerPageWidth!.value > 0) {
      const progress = Math.min(1, Math.max(0, scrollX!.value / pagerPageWidth!.value))
      return {
        transform: [{ translateX: progress * segment }],
      }
    }
    return {
      transform: [{ translateX: indicatorX.value }],
    }
  })

  const segmentWidth = trackWidth > 0 ? trackWidth / 2 : 0

  return (
    <View className="bg-muted w-full rounded-lg p-1">
      <View
        className="relative flex-row"
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width
          if (width !== trackWidth) {
            setTrackWidth(width)
            trackWidthSV.value = width
            if (!pagerLinked) {
              const index = scheduleType === "morning_pickup" ? 0 : 1
              const nextX = index * (width / 2)
              requestAnimationFrame(() => {
                indicatorX.value = nextX
              })
            }
          }
        }}
      >
        {segmentWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                width: segmentWidth,
                borderRadius: 6,
                backgroundColor: TAB_ACTIVE_BG,
                elevation: 1,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.05,
                shadowRadius: 2,
              },
              indicatorStyle,
            ]}
          />
        ) : null}
        {TABS.map((tab) => {
          const selected = scheduleType === tab.value
          return (
            <Pressable
              key={tab.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              className="flex-1 flex-row items-center justify-center gap-1 rounded-md px-1.5 py-2"
              onPress={() => onScheduleTypeChange(tab.value)}
            >
              <Image
                source={SCHEDULE_JOURNEY_TAB_ICONS[tab.value]}
                style={{
                  width: TAB_ICON_SIZE,
                  height: TAB_ICON_SIZE,
                  opacity: selected ? 1 : 0.5,
                }}
                contentFit="contain"
                accessibilityIgnoresInvertColors
              />
              <Text
                className="shrink text-xs font-medium"
                numberOfLines={1}
                style={{ color: selected ? TAB_ACTIVE_TEXT : TAB_INACTIVE_TEXT }}
              >
                {tab.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}