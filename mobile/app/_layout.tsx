import "react-native-gesture-handler";
import { Platform, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  SplashScreenGate,
  SplashScreenHideOnMount,
} from "../components/splash-screen-gate";
import { AuthProvider } from "../hooks/use-auth";
import { PortalInboxProvider } from "../hooks/use-portal-inbox";
import { PortalToastHost } from "../components/notifications/portal-notification-toast";
import { ensurePushNotificationsBootstrapped } from "../services/notifications/push-bootstrap";
import { stackFade } from "../lib/stack-screen-options";

void SplashScreen.preventAutoHideAsync().catch(() => {});
void ensurePushNotificationsBootstrapped().catch(() => {});

void Platform.OS;

/**
 * Debug: set in mobile/.env then restart Metro with --clear
 * - `1` or `true`: Stack/screens only; skips Auth
 * - `bare`: Text screen only (no expo-router)
 */
const MINIMAL = process.env.EXPO_PUBLIC_MINIMAL_BOOTSTRAP;
const MINIMAL_BARE = MINIMAL === "bare";
const MINIMAL_LIGHT = MINIMAL === "1" || MINIMAL === "true";

if (!MINIMAL) {
  require("../global.css");
}

export default function RootLayout() {
  if (MINIMAL_BARE) {
    return (
      <SplashScreenHideOnMount>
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
          Bare bootstrap OK{"\n"}(no global.css, Auth, expo-router / react-native-screens)
        </Text>
      </View>
      </SplashScreenHideOnMount>
    );
  }

  if (MINIMAL_LIGHT) {
    return (
      <SplashScreenHideOnMount>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <BottomSheetModalProvider>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
            </Stack>
          </BottomSheetModalProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
      </SplashScreenHideOnMount>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
      <SafeAreaProvider>
        <BottomSheetModalProvider>
          <AuthProvider>
            <PortalInboxProvider>
              <SplashScreenGate>
                <StatusBar style="dark" />
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="(auth)" />
                  <Stack.Screen name="account" />
                  <Stack.Screen name="(teacher)" />
                  <Stack.Screen name="(student)" />
                  <Stack.Screen name="(parent)" />
                  <Stack.Screen
                    name="modals/fee-payment"
                    options={{ presentation: "modal", headerShown: false, ...stackFade }}
                  />
                  <Stack.Screen name="+not-found" options={stackFade} />
                </Stack>
                <PortalToastHost />
              </SplashScreenGate>
            </PortalInboxProvider>
          </AuthProvider>
        </BottomSheetModalProvider>
      </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}