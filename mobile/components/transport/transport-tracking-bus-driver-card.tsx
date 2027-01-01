import { Linking, Pressable, Text, View } from "react-native"
import { Image } from "expo-image"
import { Ionicons } from "@expo/vector-icons"

import {
  transportVehicleIllustrationSource,
  vehicleTypeLabel,
} from "../../lib/transport-vehicle-illustrations"
export function TransportTrackingBusDriverCard({
  vehicleType,
  registrationNumber,
  routeName,
  driverName,
  driverMobile,
}: {
  vehicleType: string | null | undefined
  registrationNumber: string | null
  routeName: string | null
  driverName: string | null
  driverMobile: string | null
}) {
  const illustration = transportVehicleIllustrationSource(vehicleType ?? "bus")
  const tel = driverMobile?.replace(/[^\d+]/g, "")
  const vehicleLine = [registrationNumber ?? "Vehicle not assigned", routeName].filter(Boolean).join(" · ")

  async function callDriver() {
    if (!tel) return
    const url = `tel:${tel}`
    try {
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url)
      }
    } catch {
      // no-op
    }
  }

  return (
    <View className="flex-row items-center gap-3 rounded-xl border border-border bg-card p-4">
      <Image
        source={illustration}
        style={{ width: 32, height: 56 }}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {vehicleTypeLabel[vehicleType ?? "bus"] ?? "Vehicle"} & driver
        </Text>
        <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
          {driverName ?? "Driver not assigned"}
        </Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={2}>
          {vehicleLine}
        </Text>
      </View>
      {tel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Call driver ${driverName ?? ""}`.trim()}
          onPress={() => void callDriver()}
          className="h-11 w-11 items-center justify-center rounded-full bg-primary active:opacity-90"
        >
          <Ionicons name="call" size={20} color="#ffffff" />
        </Pressable>
      ) : (
        <Text className="max-w-[88px] text-right text-xs text-muted-foreground">No driver phone on record</Text>
      )}
    </View>
  )
}