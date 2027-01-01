import { useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"

import { AuthFormScroll } from "@/components/auth/auth-form-scroll"
import { AppLogo } from "@/components/brand/app-logo"
import { PrimaryButton } from "@/components/ui/primary-button"
import { TextField } from "@/components/ui/text-field"
import { driverApi, setDriverApiSession } from "@/services/api/client"
import { useDriverDashboard } from "@/hooks/use-driver-dashboard"
import { saveDriverSession } from "@/services/auth/session-store"
import { APP_THEME } from "@/lib/theme-colors"

export default function DriverLoginScreen() {
  const { reloadSession } = useDriverDashboard()
  const [schoolCode, setSchoolCode] = useState("")
  const [mobile, setMobile] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit() {
    setPending(true)
    setError(null)
    try {
      setDriverApiSession(null, schoolCode)
      const result = await driverApi<{
        user: { mustChangePassword: boolean }
        session: { accessToken: string; refreshToken: string; absoluteExpiresAt: string }
      }>("/v1/mobile/driver/auth/login", {
        method: "POST",
        body: JSON.stringify({ mobile, password }),
      })
      await saveDriverSession({
        accessToken: result.session.accessToken,
        refreshToken: result.session.refreshToken,
        absoluteExpiresAt: result.session.absoluteExpiresAt,
        schoolCode,
      })
      setDriverApiSession(result.session.accessToken, schoolCode)
      if (result.user.mustChangePassword) {
        router.replace("/(auth)/change-password")
        return
      }
      await reloadSession()
      router.replace("/(tabs)")
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Login failed. Check school code, mobile, and password.")
    } finally {
      setPending(false)
    }
  }

  return (
    <View className="flex-1 bg-background" style={styles.screen}>
      <AuthFormScroll>
        <View className="items-center gap-2" style={styles.hero}>
          <AppLogo size={112} />
          <Text className="text-2xl font-semibold text-foreground" style={styles.heroTitle}>
            Driver
          </Text>
          <Text className="text-center text-base text-muted-foreground" style={styles.heroSubtitle}>
            Sign in with your school driver account
          </Text>
        </View>

        <TextField
          label="School code"
          value={schoolCode}
          onChangeText={setSchoolCode}
          placeholder="Enter school code"
          autoCapitalize="characters"
          helperText="Use the code provided by your school"
        />
        <TextField
          label="Mobile number"
          value={mobile}
          onChangeText={setMobile}
          placeholder="Enter mobile number"
          keyboardType="phone-pad"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Enter password"
          secureTextEntry={!showPassword}
          rightAccessory={
            <Pressable accessibilityRole="button" onPress={() => setShowPassword((current) => !current)} className="p-2">
              <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#737373" />
            </Pressable>
          }
        />

        {error ? (
          <Text className="text-sm text-destructive" style={styles.error}>
            {error}
          </Text>
        ) : null}

        <PrimaryButton label="Login" onPress={() => void submit()} loading={pending} disabled={pending} />
      </AuthFormScroll>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: APP_THEME.background,
  },
  hero: {
    alignItems: "center",
    gap: 8,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "600",
    color: APP_THEME.foreground,
  },
  heroSubtitle: {
    textAlign: "center",
    fontSize: 16,
    color: APP_THEME.mutedForeground,
  },
  error: {
    fontSize: 14,
    color: APP_THEME.destructive,
  },
})