import { Stack } from "expo-router"

import { KeyboardRouteProvider } from "../../components/layout/keyboard-route-provider"
import { portalStackScreenOptions, stackFade } from "../../lib/stack-screen-options"

export default function AuthLayout() {
  return (
    <KeyboardRouteProvider>
      <Stack screenOptions={{ ...portalStackScreenOptions, ...stackFade }} />
    </KeyboardRouteProvider>
  )
}