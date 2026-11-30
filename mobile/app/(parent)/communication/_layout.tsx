import { Stack } from "expo-router"

import { stackFade } from "../../../lib/stack-screen-options"

export default function ParentCommunicationLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[conversationId]" options={stackFade} />
    </Stack>
  )
}