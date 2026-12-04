import { Redirect } from "expo-router"

import { LoadingState } from "../components/states/screen-state"
import { useAuth } from "../hooks/use-auth"
import { homeRouteForRole, REQUIRED_PASSWORD_CHANGE_ROUTE } from "../lib/portal-navigation"

export default function Index() {
  const { ready, user } = useAuth()
  if (!ready) {
    return <LoadingState message="Starting MMK School…" />
  }
  if (!user) {
    return <Redirect href="/(auth)/login" />
  }
  if (user.mustChangePassword) {
    return <Redirect href={REQUIRED_PASSWORD_CHANGE_ROUTE} />
  }
  return <Redirect href={homeRouteForRole(user.role)} />
}