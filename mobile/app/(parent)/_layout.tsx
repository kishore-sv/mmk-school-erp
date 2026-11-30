import { Stack } from "expo-router"

import { RoleGuard } from "../../components/navigation/role-guard"
import { ChildSwitcherProvider } from "../../components/parent/child-switcher"

export default function ParentLayout() {
  return (
    <RoleGuard role="parent">
      <ChildSwitcherProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </ChildSwitcherProvider>
    </RoleGuard>
  )
}