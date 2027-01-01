import { Text, View } from "react-native"
import { Image } from "expo-image"

import type { DriverAssignment } from "@/services/driver/types"
import {
  transportVehicleIllustrationSource,
  vehicleTypeLabel,
} from "@/lib/transport-vehicle-illustrations"

export function DriverVehicleCard({
  assignment,
  driverName,
}: {
  assignment: DriverAssignment
  driverName: string | null
}) {
  const { vehicle, route } = assignment
  const illustration = transportVehicleIllustrationSource(vehicle.vehicleType)

  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">
      <View className="flex-row items-stretch">
        <View className="flex-1 gap-2 p-4">
          <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assigned vehicle</Text>
          <Text className="text-2xl font-bold tracking-wide text-foreground">{vehicle.registrationNumber}</Text>
          {vehicle.vehicleName ? <Text className="text-base font-medium text-foreground">{vehicle.vehicleName}</Text> : null}
          <Text className="text-sm text-muted-foreground">
            {vehicleTypeLabel[vehicle.vehicleType] ?? vehicle.vehicleType}
          </Text>
          <View className="mt-2 border-t border-border pt-3 gap-1">
            <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Route</Text>
            <Text className="text-base font-medium text-foreground">{route.routeName}</Text>
            {driverName ? (
              <Text className="text-sm text-muted-foreground">Driver · {driverName}</Text>
            ) : null}
          </View>
        </View>
        <View className="w-[108px] items-center justify-center bg-muted/40 px-2 py-4">
          <Image source={illustration} style={{ width: 72, height: 140 }} contentFit="contain" />
        </View>
      </View>
    </View>
  )
}