import { Redirect } from "expo-router"

import { LoadingState } from "../components/states/screen-state"
import { useAuth } from "../hooks/use-auth"
import type { PortalRole } from "../types/portal"

function homeForRole(role: PortalRole): string {
  if (role === "teacher") return "/(teacher)/(tabs)"
  if (role === "student") return "/(student)/(tabs)"
  return "/(parent)/(tabs)"
}

export default function Index() {
  const { ready, user } = useAuth()
  if (!ready) {
    return <LoadingState message="Starting MMK School…" />
  }
  if (!user) {
    return <Redirect href="/(auth)/login" />
  }
  return <Redirect href={homeForRole(user.role)} />
}