import { useState } from "react"
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native"
import { router } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { ScreenHeader } from "../navigation/screen-header"
import { PasswordInputField } from "./password-input-field"
import { PrimaryButton } from "../ui/primary-button"
import { useAuth } from "../../hooks/use-auth"
import { changePortalPassword } from "../../services/auth/auth-api"
import { homeRouteForRole } from "../../lib/portal-navigation"
import type { ApiFailure } from "../../services/api/api-error"

type ChangePasswordScreenProps = {
  /** When true, hide back navigation and require a new password before using the app. */
  forced?: boolean
}

export function ChangePasswordScreen({ forced: forcedProp }: ChangePasswordScreenProps) {
  const insets = useSafeAreaInsets()
  const { user, session, logout, replaceSession } = useAuth()
  const forced = forcedProp ?? user?.mustChangePassword === true

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  if (!user || !session) {
    return null
  }

  const activeUser = user
  const activeSession = session

  async function onSubmit() {
    setError("")
    if (!newPassword.trim()) {
      setError("Enter a new password.")
      return
    }
    if (newPassword !== confirmPassword) {
      setError("The passwords do not match.")
      return
    }
    if (!forced && !currentPassword) {
      setError("Enter your current password.")
      return
    }

    setPending(true)
    try {
      const result = await changePortalPassword(activeUser.schoolCode, activeSession.accessToken, {
        currentPassword: forced ? undefined : currentPassword,
        newPassword,
        confirmPassword,
      })
      await replaceSession(result.user, result.session)
      router.replace(homeRouteForRole(result.user.role))
    } catch (caught) {
      setError((caught as ApiFailure).message || "Could not update the password.")
    } finally {
      setPending(false)
    }
  }

  const teacherResetHint = activeUser.role === "teacher" && !forced

  return (
    <View className="flex-1 bg-background">
      {!forced ? <ScreenHeader title="Change password" /> : null}
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: forced ? insets.top + 24 : 16,
            paddingBottom: insets.bottom + 24,
            paddingHorizontal: 24,
            gap: 16,
          }}
        >
          {forced ? (
            <View className="gap-2">
              <Text className="text-2xl font-semibold text-foreground">Change your password</Text>
              <Text className="text-base text-muted-foreground">
                Your school issued a temporary password. Choose a new password before opening the rest of the portal.
              </Text>
            </View>
          ) : (
            <Text className="text-base text-muted-foreground">
              Use at least 8 characters with a letter and a number.
            </Text>
          )}

          {!forced ? (
            <PasswordInputField
              label="Current password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Current password"
            />
          ) : null}

          <PasswordInputField
            label="New password"
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="New password"
          />
          <PasswordInputField
            label="Confirm password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Confirm password"
          />

          {teacherResetHint ? (
            <Pressable
              accessibilityRole="link"
              onPress={() =>
                router.push({
                  pathname: "/(auth)/forgot-password",
                  params: { schoolCode: activeUser.schoolCode, email: activeUser.loginUsername },
                })
              }
            >
              <Text className="text-sm text-foreground underline">Reset via email instead</Text>
            </Pressable>
          ) : null}

          {error ? <Text className="text-sm text-destructive">{error}</Text> : null}

          <PrimaryButton
            label={forced ? "Save and continue" : "Update password"}
            onPress={() => void onSubmit()}
            loading={pending}
            disabled={pending}
          />

          {forced ? (
            <Pressable accessibilityRole="button" onPress={() => void logout()} className="py-2">
              <Text className="text-center text-sm text-muted-foreground">Sign out</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}