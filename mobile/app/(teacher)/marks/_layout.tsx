import { Stack } from "expo-router"

import { stackFade } from "../../../lib/stack-screen-options"

export default function TeacherMarksLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[submissionId]" options={stackFade} />
    </Stack>
  )
}