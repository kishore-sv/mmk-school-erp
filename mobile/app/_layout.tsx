import "react-native-gesture-handler"
/** Prime react-native before NativeWind inject (global.css → react-native-css). */
import { Platform, Text, View } from "react-native"
void Platform.OS

/**
 * Debug: set in mobile/.env then restart Metro with --clear
 * - `1` or `true`: no global.css / Gluestack / Auth; Stack + screens only
 * - `bare`: Text screen only (no expo-router → exercises neither screens nor NativeWind)
 */
const MINIMAL = process.env.EXPO_PUBLIC_MINIMAL_BOOTSTRAP
const MINIMAL_BARE = MINIMAL === "bare"
const MINIMAL_LIGHT = MINIMAL === "1" || MINIMAL === "true"

if (!MINIMAL) {
  require("../global.css")
}

export default function RootLayout() {
  if (MINIMAL_BARE) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
          backgroundColor: "#fff",
        }}
      >
        <Text style={{ fontSize: 16, textAlign: "center" }}>
          Bare bootstrap OK{"\n"}(no global.css, Gluestack, Auth, expo-router / react-native-screens)
        </Text>
      </View>
    )
  }

  if (MINIMAL_LIGHT) {
    // Deferred require: screens load on first render, not before NativeWind / auth modules.
    const { Stack } = require("expo-router") as typeof import("expo-router")
    const { SafeAreaProvider } = require("react-native-safe-area-context") as typeof import("react-native-safe-area-context")

    return (
      <SafeAreaProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
        </Stack>
      </SafeAreaProvider>
    )
  }

  const { Stack } = require("expo-router") as typeof import("expo-router")
  const { StatusBar } = require("expo-status-bar") as typeof import("expo-status-bar")
  const { SafeAreaProvider } = require("react-native-safe-area-context") as typeof import("react-native-safe-area-context")
  const { GluestackUIProvider } = require("../components/ui/gluestack-ui-provider") as typeof import("../components/ui/gluestack-ui-provider")
  const { AuthProvider } = require("../hooks/use-auth") as typeof import("../hooks/use-auth")

  return (
    <GluestackUIProvider>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(teacher)" />
            <Stack.Screen name="(student)" />
            <Stack.Screen name="(parent)" />
            <Stack.Screen
              name="modals/fee-payment"
              options={{ presentation: "modal", headerShown: false }}
            />
          </Stack>
        </AuthProvider>
      </SafeAreaProvider>
    </GluestackUIProvider>
  )
}