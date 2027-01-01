import { useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"

import { AuthFormScroll } from "@/components/auth/auth-form-scroll"
import { AppLogo } from "@/components/brand/app-logo"
import { PrimaryButton } from "@/components/ui/primary-button"
import { TextField } from "@/components/ui/text-field"
import { APP_THEME } from "@/lib/theme-colors"
import { driverApi, setDriverApiSession } from "@/services/api/client"
import { useDriverDashboard } from "@/hooks/use-driver-dashboard"
import { readDriverSession, saveDriverSession } from "@/services/auth/session-store"

export default function DriverChangePasswordScreen() {
  const { reloadSession } = useDriverDashboard()
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit() {
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.")
      return
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }
    const stored = await readDriverSession()
    if (!stored) {
      router.replace("/(auth)/login")
      return
    }
    setPending(true)
    setError(null)
    try {
      setDriverApiSession(stored.accessToken, stored.schoolCode)
      const result = await driverApi<{
        user: { mustChangePassword: boolean }
        session: { accessToken: string; refreshToken: string; absoluteExpiresAt: string }
      }>("/v1/mobile/driver/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ newPassword, confirmPassword }),
      })
      await saveDriverSession({
        ...stored,
        accessToken: result.session.accessToken,
        refreshToken: result.session.refreshToken,
        absoluteExpiresAt: result.session.absoluteExpiresAt,
      })
      setDriverApiSession(result.session.accessToken, stored.schoolCode)
      await reloadSession()
      router.replace("/(tabs)")
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update password.")
    } finally {
      setPending(false)
    }
  }

  return (
    <View style={styles.screen}>
      <AuthFormScroll>
        <View style={styles.hero}>
          <View style={styles.logoFrame}>
            <AppLogo size={88} />
          </View>
          <Text style={styles.heroTitle}>Set a new password</Text>
          <Text style={styles.heroSubtitle}>Your school requires a new password before you can use the driver app.</Text>
        </View>
        <TextField
          label="New password"
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="At least 8 characters"
          secureTextEntry={!showNewPassword}
          rightAccessory={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showNewPassword ? "Hide new password" : "Show new password"}
              onPress={() => setShowNewPassword((v) => !v)}
              className="p-2"
            >
              <Ionicons name={showNewPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#737373" />
            </Pressable>
          }
        />
        <TextField
          label="Confirm password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Re-enter password"
          secureTextEntry={!showConfirmPassword}
          rightAccessory={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              onPress={() => setShowConfirmPassword((v) => !v)}
              className="p-2"
            >
              <Ionicons name={showConfirmPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#737373" />
            </Pressable>
          }
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton label="Save password" onPress={() => void submit()} loading={pending} disabled={pending} />
      </AuthFormScroll>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: APP_THEME.background },
  hero: { gap: 8, alignItems: "center" },
  logoFrame: {
    borderWidth: 1,
    borderColor: APP_THEME.border,
    borderRadius: 16,
    backgroundColor: APP_THEME.background,
    shadowColor: "#0a0a0a",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  heroTitle: { fontSize: 22, fontWeight: "600", color: APP_THEME.foreground },
  heroSubtitle: { fontSize: 15, color: APP_THEME.mutedForeground, lineHeight: 22 },
  error: { fontSize: 14, color: APP_THEME.destructive },
})