import { ActivityIndicator, Pressable, Text, View } from "react-native"

import type { TransportRouteDetail } from "../../services/portal/transport-api"
import { TransportRouteTimeline } from "./transport-route-timeline"
import { TransportVehicleHeader } from "./transport-vehicle-header"

export function TransportRouteDetailContent({
  route,
  loading,
  error,
  onRetry,
  pickupStop,
  dropStop,
}: {
  route: TransportRouteDetail | null
  loading?: boolean
  error?: string
  onRetry?: () => void
  pickupStop?: null
  dropStop?: null
}) {
  if (loading) {
    return (
      <View className="items-center py-12">
        <ActivityIndicator color="#625DF2" />
      </View>
    )
  }

  if (error) {
    return (
      <View className="gap-2 px-4 py-4">
        <Text className="text-destructive text-sm">{error}</Text>
        {onRetry ? (
          <Pressable onPress={onRetry} className="self-start rounded-lg border border-border px-3 py-2">
            <Text className="text-sm text-foreground">Retry</Text>
          </Pressable>
        ) : null}
      </View>
    )
  }

  if (!route) {
    return null
  }

  return (
    <View className="gap-4 px-4 pb-6">
      <View>
        <Text className="text-2xl font-semibold text-foreground">{route.routeName}</Text>
        <Text className="text-muted-foreground">{route.routeCode}</Text>
        {route.description ? <Text className="text-muted-foreground mt-2 text-sm">{route.description}</Text> : null}
      </View>
      <TransportVehicleHeader route={route} />
      <View>
        <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Route stops</Text>
        <TransportRouteTimeline
          schedules={route.schedules}
          pickupStop={pickupStop ?? null}
          dropStop={dropStop ?? null}
          vehicleType={route.vehicle?.vehicleType}
        />
      </View>
    </View>
  )
}