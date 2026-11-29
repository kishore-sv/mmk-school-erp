import { Redirect } from "expo-router"
import type { ReactNode } from "react"

import { LoadingState } from "../states/screen-state"
import { useAuth } from "../../hooks/use-auth"
import type { PortalRole } from "../../types/portal"

export function RoleGuard({ role, children }: { role: PortalRole; children: ReactNode }) {
  const { ready, user } = useAuth()
  if (!ready) {
    return <LoadingState />
  }
  if (!user) {
    return <Redirect href="/(auth)/login" />
  }
  if (user.role !== role) {
    return <Redirect href="/(auth)/login" />
  }
  return children
}