import { Stack } from "expo-router"

import { RoleGuard } from "../../components/navigation/role-guard"

export default function StudentLayout() {
  return (
    <RoleGuard role="student">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  )
}