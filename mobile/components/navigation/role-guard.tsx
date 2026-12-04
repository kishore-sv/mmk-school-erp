import { Redirect } from "expo-router"
import type { ReactNode } from "react"

import { LoadingState } from "../states/screen-state"
import { useAuth } from "../../hooks/use-auth"
import { REQUIRED_PASSWORD_CHANGE_ROUTE } from "../../lib/portal-navigation"
import type { PortalRole } from "../../types/portal"

export function RoleGuard({ role, children }: { role: PortalRole; children: ReactNode }) {
  const { ready, user } = useAuth()
  if (!ready) {
    return <LoadingState />
  }
  if (!user) {
    return <Redirect href="/(auth)/login" />
  }
  if (user.mustChangePassword) {
    return <Redirect href={REQUIRED_PASSWORD_CHANGE_ROUTE} />
  }
  if (user.role !== role) {
    return <Redirect href="/(auth)/login" />
  }
  return children
}