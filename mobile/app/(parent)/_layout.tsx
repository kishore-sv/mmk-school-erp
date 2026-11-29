import { Stack } from "expo-router"

import { RoleGuard } from "../../components/navigation/role-guard"

export default function ParentLayout() {
  return (
    <RoleGuard role="parent">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  )
}