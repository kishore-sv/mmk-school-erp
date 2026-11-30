import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"

import type { TransportRouteDetail } from "../../services/portal/transport-api"

const vehicleTypeLabel: Record<string, string> = {
  bus: "Bus",
  mini_bus: "Mini bus",
  van: "Van",
  other: "Other",
}

function scheduleTitle(type: "morning_pickup" | "afternoon_drop") {
  return type === "morning_pickup" ? "Morning pickup" : "Afternoon drop"
}

function displayTime(stop: { arrivalTimeDisplay: string; arrivalTime: string }) {
  return stop.arrivalTimeDisplay?.trim() || stop.arrivalTime
}

export function TransportRouteDetailContent({
  route,
  loading,
  error,
  onRetry,
}: {
  route: TransportRouteDetail | null
  loading: boolean
  error: string
  onRetry: () => void
}) {
  async function callDriver() {
    const raw = route?.driverMobile
    if (!raw) return
    const tel = raw.replace(/[^\d+]/g, "")
    const url = `tel:${tel}`
    try {
      const supported = await Linking.canOpenURL(url)
      if (supported) {
        await Linking.openURL(url)
      }
    } catch {
      // graceful no-op
    }
  }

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
        <Pressable onPress={onRetry} className="self-start rounded-lg border border-border px-3 py-2">
          <Text className="text-sm text-foreground">Retry</Text>
        </Pressable>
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
      </View>
      <View className="rounded-2xl border border-border p-4 gap-1">
        <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Vehicle</Text>
        <Text className="text-base text-foreground">{route.vehicle?.registrationNumber ?? "Not assigned"}</Text>
        {route.vehicle ? (
          <Text className="text-sm text-muted-foreground">
            {vehicleTypeLabel[route.vehicle.vehicleType] ?? route.vehicle.vehicleType}
          </Text>
        ) : null}
      </View>
      <View className="rounded-2xl border border-border p-4 gap-1">
        <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Driver</Text>
        <Text className="text-base text-foreground">{route.driverName ?? "Not provided"}</Text>
        {route.driverMobile ? (
          <>
            <Text className="text-sm text-foreground">{route.driverMobile}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void callDriver()}
              className="mt-2 flex-row items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3"
            >
              <Ionicons name="call-outline" size={18} color="#fff" />
              <Text className="font-medium text-white">Call driver</Text>
            </Pressable>
          </>
        ) : (
          <Text className="text-sm text-muted-foreground">Contact number not available</Text>
        )}
      </View>
      {route.schedules.map((schedule) => (
        <View key={schedule.scheduleType} className="gap-2">
          <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {scheduleTitle(schedule.scheduleType)}
          </Text>
          {[...schedule.stops]
            .sort((a, b) => a.sequence - b.sequence)
            .map((stop, index, ordered) => (
              <View key={stop.sequence} className="flex-row gap-3">
                <View className="w-6 items-center">
                  <Text className="text-xs text-muted-foreground">{String(stop.sequence).padStart(2, "0")}</Text>
                  {index < ordered.length - 1 ? <View className="mt-1 h-8 w-px bg-border" /> : null}
                </View>
                <View className="flex-1 border-b border-border pb-3">
                  <Text className="font-medium text-foreground">{displayTime(stop)}</Text>
                  <Text className="text-foreground">{stop.stopName}</Text>
                  {stop.landmark ? <Text className="text-xs text-muted-foreground">{stop.landmark}</Text> : null}
                </View>
              </View>
            ))}
        </View>
      ))}
    </View>
  )
}