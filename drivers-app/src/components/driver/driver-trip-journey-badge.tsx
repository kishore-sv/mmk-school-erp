import { Text, View } from "react-native"
import { Image } from "expo-image"

import { SCHEDULE_JOURNEY_TAB_ICONS } from "@/lib/schedule-journey-tab-icons"
import { journeyScheduleLabel } from "@/lib/transport-tracking-copy"
import type { TransportScheduleType } from "@/services/driver/types"

const BADGE_ICON_SIZE = 14

export function DriverTripJourneyBadge({
  scheduleType,
  compact,
}: {
  scheduleType: TransportScheduleType
  compact?: boolean
}) {
  const label = compact
    ? scheduleType === "morning_pickup"
      ? "Morning"
      : "Afternoon"
    : journeyScheduleLabel(scheduleType)

  return (
    <View className="flex-row items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5">
      <Image
        source={SCHEDULE_JOURNEY_TAB_ICONS[scheduleType]}
        style={{ width: BADGE_ICON_SIZE, height: BADGE_ICON_SIZE }}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      <Text className="text-xs font-semibold text-primary">{label}</Text>
    </View>
  )
}