import "react-native-gesture-handler";
import { Platform, Text, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../hooks/use-auth";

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
    );
  }

  if (MINIMAL_LIGHT) {
    return (
      <SafeAreaProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
        </Stack>
      </SafeAreaProvider>
    );
  }

  return (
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
  );
}