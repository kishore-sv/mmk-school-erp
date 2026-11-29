import { Stack } from "expo-router"

import { RoleGuard } from "../../components/navigation/role-guard"

export default function TeacherLayout() {
  return (
    <RoleGuard role="teacher">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  )
}