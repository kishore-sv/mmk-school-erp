import { Stack } from "expo-router"

import { portalStackScreenOptions } from "../../lib/stack-screen-options"

export default function AccountLayout() {
  return <Stack screenOptions={portalStackScreenOptions} />
}