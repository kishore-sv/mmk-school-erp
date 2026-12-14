import { Stack } from "expo-router"

import { KeyboardRouteProvider } from "../../../components/layout/keyboard-route-provider"
import { stackFade } from "../../../lib/stack-screen-options"

export default function TeacherCommunicationLayout() {
  return (
    <KeyboardRouteProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="[conversationId]" options={stackFade} />
        <Stack.Screen name="group-info" options={stackFade} />
        <Stack.Screen name="group-add-members" options={stackFade} />
      </Stack>
    </KeyboardRouteProvider>
  )
}