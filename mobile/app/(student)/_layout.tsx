import { Stack } from "expo-router"

import { FeatureRouteGuard } from "../../components/navigation/feature-route-guard"
import { RoleGuard } from "../../components/navigation/role-guard"
import { portalStackScreenOptions, stackFade } from "../../lib/stack-screen-options"

export default function StudentLayout() {
  return (
    <RoleGuard role="student">
      <FeatureRouteGuard role="student" />
      <Stack screenOptions={portalStackScreenOptions}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile" options={stackFade} />
        <Stack.Screen name="change-password" options={stackFade} />
        <Stack.Screen name="diary-homework" options={stackFade} />
        <Stack.Screen name="calendar" options={stackFade} />
        <Stack.Screen name="notifications" options={stackFade} />
        <Stack.Screen name="announcements" options={stackFade} />
        <Stack.Screen name="help/index" options={stackFade} />
        <Stack.Screen name="help/[slug]" options={stackFade} />
        <Stack.Screen name="transport-routes/index" options={stackFade} />
        <Stack.Screen name="transport-tracking/index" options={stackFade} />
      </Stack>
    </RoleGuard>
  )
}