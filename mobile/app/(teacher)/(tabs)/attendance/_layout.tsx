import { Stack } from "expo-router"

import { stackFade } from "../../../../lib/stack-screen-options"

export default function TeacherAttendanceTabLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={stackFade} />
    </Stack>
  )
}