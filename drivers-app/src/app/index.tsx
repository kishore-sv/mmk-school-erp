import { ActivityIndicator, View } from "react-native"
import { Redirect } from "expo-router"

import { useDriverDashboard } from "@/hooks/use-driver-dashboard"
import { PRIMARY_COLOR } from "@/lib/theme-colors"

export default function DriverEntryScreen() {
  const { boot } = useDriverDashboard()

  if (boot === "checking") {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={PRIMARY_COLOR} />
      </View>
    )
  }

  if (boot === "signed-out") {
    return <Redirect href="/(auth)/login" />
  }

  return <Redirect href="/(tabs)" />
}