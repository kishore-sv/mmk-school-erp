import { Redirect } from "expo-router"

import { ChangePasswordScreen } from "../../components/auth/change-password-screen"
import { LoadingState } from "../../components/states/screen-state"
import { useAuth } from "../../hooks/use-auth"

export default function TeacherChangePasswordScreen() {
  const { ready, user } = useAuth()
  if (!ready) {
    return <LoadingState />
  }
  if (!user || user.role !== "teacher") {
    return <Redirect href="/(auth)/login" />
  }
  return <ChangePasswordScreen forced={false} />
}