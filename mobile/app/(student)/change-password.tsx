import { Redirect } from "expo-router"

import { ChangePasswordScreen } from "../../components/auth/change-password-screen"
import { LoadingState } from "../../components/states/screen-state"
import { useAuth } from "../../hooks/use-auth"

export default function StudentChangePasswordScreen() {
  const { ready, user } = useAuth()
  if (!ready) {
    return <LoadingState />
  }
  if (!user || user.role !== "student") {
    return <Redirect href="/(auth)/login" />
  }
  return <ChangePasswordScreen forced={false} />
}