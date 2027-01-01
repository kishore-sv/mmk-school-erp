import "../../global.css"
import "@/services/location/background-tracking"
import "react-native-gesture-handler"
import { useEffect } from "react"
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { Stack } from "expo-router"
import * as SplashScreen from "expo-splash-screen"
import * as SystemUI from "expo-system-ui"
import { StatusBar } from "expo-status-bar"
import Toast from "react-native-toast-message"

import { AppShell } from "@/components/layout/app-shell"
import { SplashScreenGate } from "@/components/splash/splash-screen-gate"
import { DriverDashboardProvider } from "@/hooks/use-driver-dashboard"
import { portalStackScreenOptions } from "@/lib/stack-screen-options"

void SplashScreen.preventAutoHideAsync().catch(() => {})

export default function RootLayout() {
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync("#ffffff")
  }, [])

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <SplashScreenGate>
        <AppShell>
          <BottomSheetModalProvider>
            <DriverDashboardProvider>
              <StatusBar style="dark" />
              <Stack screenOptions={portalStackScreenOptions}>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              </Stack>
              <Toast />
            </DriverDashboardProvider>
          </BottomSheetModalProvider>
        </AppShell>
      </SplashScreenGate>
    </GestureHandlerRootView>
  )
}