import { useCallback, useEffect, useState } from "react"
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native"
import { router, useLocalSearchParams } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { ScreenHeader } from "../navigation/screen-header"
import { PasswordInputField } from "./password-input-field"
import { PrimaryButton } from "../ui/primary-button"
import { TextField } from "../ui/text-field"
import {
  forgotTeacherPassword,
  lookupSchool,
  resetTeacherPassword,
  verifyTeacherResetOtp,
} from "../../services/auth/auth-api"
import { useAuth } from "../../hooks/use-auth"
import { homeRouteForRole, REQUIRED_PASSWORD_CHANGE_ROUTE } from "../../lib/portal-navigation"
import type { ApiFailure } from "../../services/api/api-error"
import type { PublicSchool } from "../../types/portal"

type Step = "email" | "otp" | "password"

export function TeacherForgotPasswordScreen() {
  const insets = useSafeAreaInsets()
  const params = useLocalSearchParams<{ schoolCode?: string; email?: string }>()
  const { replaceSession } = useAuth()

  const [step, setStep] = useState<Step>("email")
  const [schoolCode, setSchoolCode] = useState(params.schoolCode?.trim().toLowerCase() ?? "")
  const [resolvedSchool, setResolvedSchool] = useState<PublicSchool | null>(null)
  const [email, setEmail] = useState(params.email?.trim() ?? "")
  const [otp, setOtp] = useState("")
  const [resetToken, setResetToken] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  const resolveSchool = useCallback(async (code: string) => {
    const trimmed = code.trim().toLowerCase()
    if (!trimmed) {
      setResolvedSchool(null)
      return
    }
    try {
      const school = await lookupSchool(trimmed)
      setResolvedSchool(school)
    } catch {
      setResolvedSchool(null)
    }
  }, [])

  useEffect(() => {
    const handle = setTimeout(() => {
      if (schoolCode.trim()) {
        void resolveSchool(schoolCode)
      }
    }, 450)
    return () => clearTimeout(handle)
  }, [schoolCode, resolveSchool])

  useEffect(() => {
    if (cooldown <= 0) {
      return
    }
    const timer = setInterval(() => {
      setCooldown((value) => (value <= 1 ? 0 : value - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  async function sendCode() {
    setError("")
    const code = schoolCode.trim().toLowerCase()
    if (!code) {
      setError("Enter your school code.")
      return
    }
    if (!email.trim()) {
      setError("Enter your work email.")
      return
    }
    setPending(true)
    try {
      const result = await forgotTeacherPassword(code, email.trim())
      setMessage(result.message)
      setStep("otp")
      setCooldown(60)
    } catch (caught) {
      setError((caught as ApiFailure).message || "Could not send the code.")
    } finally {
      setPending(false)
    }
  }

  async function verifyCode() {
    setError("")
    const code = schoolCode.trim().toLowerCase()
    if (otp.trim().length !== 6) {
      setError("Enter the 6-digit code from your email.")
      return
    }
    setPending(true)
    try {
      const result = await verifyTeacherResetOtp(code, email.trim(), otp.trim())
      setResetToken(result.resetToken)
      setStep("password")
    } catch (caught) {
      setError((caught as ApiFailure).message || "The code is invalid or has expired.")
    } finally {
      setPending(false)
    }
  }

  async function savePassword() {
    setError("")
    if (!newPassword.trim()) {
      setError("Enter a new password.")
      return
    }
    if (newPassword !== confirmPassword) {
      setError("The passwords do not match.")
      return
    }
    setPending(true)
    try {
      const result = await resetTeacherPassword({
        schoolCode: schoolCode.trim().toLowerCase(),
        resetToken,
        newPassword,
        confirmPassword,
      })
      await replaceSession(result.user, result.session)
      if (result.user.mustChangePassword) {
        router.replace(REQUIRED_PASSWORD_CHANGE_ROUTE)
      } else {
        router.replace(homeRouteForRole(result.user.role))
      }
    } catch (caught) {
      setError((caught as ApiFailure).message || "Could not reset the password.")
    } finally {
      setPending(false)
    }
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Reset password" />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingBottom: insets.bottom + 24,
            gap: 16,
          }}
        >
          <Text className="text-base text-muted-foreground">
            Teachers can reset a forgotten password using a code sent to their work email.
          </Text>

          {step === "email" ? (
            <>
              <TextField
                label="School code"
                value={schoolCode}
                onChangeText={setSchoolCode}
                placeholder="School code"
                autoCapitalize="none"
              />
              {resolvedSchool ? (
                <Text className="text-sm text-muted-foreground">{resolvedSchool.name}</Text>
              ) : null}
              <TextField
                label="Work email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@school.edu"
                keyboardType="email-address"
                autoCapitalize="none"
              />
              {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
              <PrimaryButton label="Send code" onPress={() => void sendCode()} loading={pending} disabled={pending} />
            </>
          ) : null}

          {step === "otp" ? (
            <>
              {message ? <Text className="text-sm text-muted-foreground">{message}</Text> : null}
              <TextField
                label="Verification code"
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit code"
                keyboardType="numeric"
                autoCapitalize="none"
              />
              {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
              <PrimaryButton label="Continue" onPress={() => void verifyCode()} loading={pending} disabled={pending} />
              <PrimaryButton
                label={cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                onPress={() => void sendCode()}
                disabled={pending || cooldown > 0}
              />
            </>
          ) : null}

          {step === "password" ? (
            <>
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
              {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
              <PrimaryButton label="Save password" onPress={() => void savePassword()} loading={pending} disabled={pending} />
            </>
          ) : null}

          <Pressable accessibilityRole="button" onPress={() => router.back()} className="py-2">
            <Text className="text-center text-sm text-muted-foreground">Back to sign in</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}