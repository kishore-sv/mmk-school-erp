import { useCallback, useEffect, useState } from "react"
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { Redirect, router } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { RoleSelect } from "../../components/auth/role-select"
import { PrimaryButton } from "../../components/ui/primary-button"
import { TextField } from "../../components/ui/text-field"
import { lookupSchool } from "../../services/auth/auth-api"
import { loadLastSchoolCode } from "../../services/auth/session-store"
import { useAuth } from "../../hooks/use-auth"
import { homeRouteForRole, REQUIRED_PASSWORD_CHANGE_ROUTE } from "../../lib/portal-navigation"
import type { PortalRole, PublicSchool } from "../../types/portal"

export default function LoginScreen() {
  const insets = useSafeAreaInsets()
  const { ready, user, login, logout } = useAuth()

  const [schoolCode, setSchoolCode] = useState("")
  const [resolvedSchool, setResolvedSchool] = useState<PublicSchool | null>(null)
  const [role, setRole] = useState<PortalRole | null>(null)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [lookupPending, setLookupPending] = useState(false)
  const [formError, setFormError] = useState("")
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    void loadLastSchoolCode().then((code) => {
      if (code) {
        setSchoolCode(code)
      }
    })
  }, [])

  const resolveSchool = useCallback(async (code: string) => {
    const trimmed = code.trim().toLowerCase()
    if (!trimmed) {
      setResolvedSchool(null)
      return
    }
    setLookupPending(true)
    try {
      const school = await lookupSchool(trimmed)
      setResolvedSchool(school)
      setFieldErrors((errors) => ({ ...errors, schoolCode: "" }))
    } catch (error) {
      setResolvedSchool(null)
      setFieldErrors((errors) => ({
        ...errors,
        schoolCode: error instanceof Error ? error.message : "School not found.",
      }))
    } finally {
      setLookupPending(false)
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

  if (ready && user) {
    if (user.mustChangePassword) {
      return <Redirect href={REQUIRED_PASSWORD_CHANGE_ROUTE} />
    }
    return <Redirect href={homeRouteForRole(user.role)} />
  }

  async function onSubmit() {
    const errors: Record<string, string> = {}
    if (!schoolCode.trim()) errors.schoolCode = "School code is required."
    if (!role) errors.role = "Select your user type."
    if (!username.trim()) errors.username = "Username is required."
    if (!password) errors.password = "Password is required."
    if (!resolvedSchool) errors.schoolCode = errors.schoolCode || "Enter a valid school code."
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    if (user && user.schoolCode.toLowerCase() !== schoolCode.trim().toLowerCase()) {
      await logout()
    }

    setPending(true)
    setFormError("")
    try {
      await login({
        schoolCode: schoolCode.trim().toLowerCase(),
        role: role!,
        username: username.trim(),
        password,
      })
      setPassword("")
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sign in failed."
      setFormError(message)
      setPassword("")
    } finally {
      setPending(false)
    }
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={insets.top}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 24,
          gap: 20,
        }}
      >
        <View className="items-center gap-2">
          <Text className="text-2xl font-semibold text-foreground">MMK School</Text>
          {resolvedSchool ? (
            <View className="items-center gap-2">
              {resolvedSchool.logoUrl ? (
                <Image source={{ uri: resolvedSchool.logoUrl }} className="h-12 w-12 rounded-full" resizeMode="cover" />
              ) : null}
              <Text className="text-base text-muted-foreground">{resolvedSchool.name}</Text>
            </View>
          ) : (
            <Text className="text-center text-base text-muted-foreground">Sign in to your school portal</Text>
          )}
        </View>

        <Image
          source={require("../../assets/illustrations/login-education.png")}
          accessibilityIgnoresInvertColors
          className="h-44 w-full"
          resizeMode="contain"
        />

        <TextField
          label="School Code"
          value={schoolCode}
          onChangeText={setSchoolCode}
          placeholder="Enter school code"
          autoCapitalize="none"
          helperText="Enter the code provided by your school"
          error={fieldErrors.schoolCode}
        />
        {lookupPending ? <Text className="text-sm text-muted-foreground">Looking up school…</Text> : null}

        <RoleSelect value={role} onChange={setRole} error={fieldErrors.role} />

        <TextField
          label="User Name"
          value={username}
          onChangeText={setUsername}
          placeholder="Enter username"
          autoCapitalize="none"
          keyboardType={role === "teacher" ? "email-address" : "default"}
          error={fieldErrors.username}
        />

        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Enter password"
          secureTextEntry={!showPassword}
          error={fieldErrors.password}
          rightAccessory={
            <Pressable accessibilityRole="button" onPress={() => setShowPassword((current) => !current)} className="p-2">
              <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#737373" />
            </Pressable>
          }
        />

        {formError ? <Text className="text-sm text-destructive">{formError}</Text> : null}

        {role === "teacher" ? (
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              router.push({
                pathname: "/(auth)/forgot-password",
                params: {
                  schoolCode: schoolCode.trim().toLowerCase(),
                  email: username.trim(),
                },
              })
            }
            className="self-start"
          >
            <Text className="text-sm text-foreground underline">Forgot password?</Text>
          </Pressable>
        ) : role === "student" || role === "parent" ? (
          <Text className="text-sm text-muted-foreground">Contact your school office if you are locked out.</Text>
        ) : null}

        <PrimaryButton label="Login" onPress={() => void onSubmit()} loading={pending} disabled={pending} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}