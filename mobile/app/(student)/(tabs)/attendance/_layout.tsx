import { Stack } from "expo-router"

import { stackFade } from "../../../../lib/stack-screen-options"

export default function StudentAttendanceTabLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={stackFade} />
    </Stack>
  )
}