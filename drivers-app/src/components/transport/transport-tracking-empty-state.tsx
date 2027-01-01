import { Image } from "expo-image"
import { Text, View } from "react-native"

import { PrimaryButton } from "../ui/primary-button"
import { transportTrackingEmptyStateCopy, type TransportTrackingScheduleType } from "../../lib/transport-tracking-copy"
import { TRANSPORT_VEHICLE_ILLUSTRATIONS } from "../../lib/transport-vehicle-illustrations"

export function TransportTrackingEmptyState({
  scheduleType,
  onRefresh,
  refreshing,
}: {
  scheduleType: TransportTrackingScheduleType
  onRefresh?: () => void
  refreshing?: boolean
}) {
  const { title, description } = transportTrackingEmptyStateCopy(scheduleType)

  return (
    <View className="items-center px-6 py-10">
      <Image
        source={TRANSPORT_VEHICLE_ILLUSTRATIONS.busNotStarted}
        style={{ width: 220, height: 127 }}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      <Text className="mt-4 text-center text-lg font-semibold text-foreground">{title}</Text>
      <Text className="mt-2 max-w-sm text-center text-sm leading-relaxed text-muted-foreground">{description}</Text>
      {onRefresh ? (
        <PrimaryButton
          className="mt-6 max-w-xs"
          label={refreshing ? "Refreshing…" : "Refresh"}
          onPress={onRefresh}
          loading={refreshing}
          disabled={refreshing}
        />
      ) : null}
    </View>
  )
}