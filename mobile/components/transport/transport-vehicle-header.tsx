import { Linking, Pressable, Text, View } from "react-native"
import { Image } from "expo-image"
import { Ionicons } from "@expo/vector-icons"

import {
  transportVehicleIllustrationSource,
  vehicleTypeLabel,
} from "../../lib/transport-vehicle-illustrations"
import type { TransportRouteDetail } from "../../services/portal/transport-api"

export function TransportVehicleHeader({ route }: { route: TransportRouteDetail }) {
  const vehicle = route.vehicle
  const vehicleType = vehicle?.vehicleType ?? "bus"
  const illustration = transportVehicleIllustrationSource(vehicleType)

  async function callDriver() {
    const raw = route.driverMobile
    if (!raw) return
    const tel = raw.replace(/[^\d+]/g, "")
    const url = `tel:${tel}`
    try {
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url)
      }
    } catch {
      // graceful no-op
    }
  }

  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">
      <View className="flex-row items-stretch">
        <View className="flex-1 gap-2 p-4">
          <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Vehicle</Text>
          <Text className="text-lg font-semibold text-foreground">
            {vehicle?.registrationNumber ?? "Not assigned"}
          </Text>
          {vehicle?.vehicleName ? <Text className="text-base text-foreground">{vehicle.vehicleName}</Text> : null}
          <Text className="text-sm text-muted-foreground">
            {vehicleTypeLabel[vehicleType] ?? vehicleType}
            {route.routeCode ? ` · ${route.routeCode}` : ""}
          </Text>
          <View className="mt-1 border-t border-border pt-3">
            <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Driver</Text>
            <Text className="mt-1 text-base text-foreground">{route.driverName ?? "Not provided"}</Text>
            {route.driverMobile ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void callDriver()}
                className="mt-2 flex-row items-center gap-2 self-start"
              >
                <View className="h-9 w-9 items-center justify-center rounded-full bg-primary">
                  <Ionicons name="call" size={18} color="#fff" />
                </View>
                <Text className="text-sm font-medium text-foreground">{route.driverMobile}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        <View className="w-[108px] items-center justify-center bg-muted/40 px-2 py-4">
          <Image
            source={illustration}
            style={{ width: 72, height: 140 }}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
        </View>
      </View>
    </View>
  )
}