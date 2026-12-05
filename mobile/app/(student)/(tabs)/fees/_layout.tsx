import { Stack } from "expo-router"

import { stackFade } from "../../../../lib/stack-screen-options"

export default function StudentFeesLayout() {
  return (
    <Stack screenOptions={stackFade}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  )
}