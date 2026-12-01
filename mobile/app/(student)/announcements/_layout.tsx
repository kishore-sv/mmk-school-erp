import { Stack } from "expo-router"

import { stackFade } from "../../../lib/stack-screen-options"

export default function StudentAnnouncementsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[inboxId]" options={stackFade} />
    </Stack>
  )
}