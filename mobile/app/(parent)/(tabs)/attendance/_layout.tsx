import { Stack } from "expo-router"

import { stackFade } from "../../../../lib/stack-screen-options"

export default function ParentAttendanceTabLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={stackFade} />
    </Stack>
  )
}