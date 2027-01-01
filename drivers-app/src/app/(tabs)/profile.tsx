import { useCallback, useState } from "react"
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native"
import { useFocusEffect } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"
import Toast from "react-native-toast-message"

import { DriverAvatar } from "@/components/ui/driver-avatar"
import { ActionConfirmModal } from "@/components/ui/action-confirm-modal"
import { DestructiveButton } from "@/components/ui/destructive-button"
import { PrimaryButton } from "@/components/ui/primary-button"
import { TextField } from "@/components/ui/text-field"
import { PortalRefreshControl } from "@/components/ui/portal-refresh-control"
import { useDriverDashboard } from "@/hooks/use-driver-dashboard"
import { driverProfilePhotoUrl } from "@/lib/driver-profile-photo"
import { driverApi, setDriverApiSession } from "@/services/api/client"
import { readDriverSession, saveDriverSession } from "@/services/auth/session-store"
import { toApiFailure } from "@/services/api/api-error"

function ProfileRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) {
    return null
  }
  return (
    <View className="border-t border-border py-3">
      <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</Text>
      <Text className="mt-1 text-base text-foreground">{value}</Text>
    </View>
  )
}

export default function DriverProfileScreen() {
  const insets = useSafeAreaInsets()
  const { user, assignmentData, logout, refreshAll } = useDriverDashboard()
  const assignment = assignmentData?.assignment
  const displayName = assignmentData?.driver?.name ?? user?.displayName ?? "Driver"
  const driverPhotoUrl = driverProfilePhotoUrl(assignmentData, user)

  const [refreshing, setRefreshing] = useState(false)

  useFocusEffect(
    useCallback(() => {
      void refreshAll()
    }, [refreshAll]),
  )

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await refreshAll()
    } finally {
      setRefreshing(false)
    }
  }, [refreshAll])

  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [passwordPending, setPasswordPending] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [logoutConfirm, setLogoutConfirm] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)

  const mustChangeOnly = user?.mustChangePassword ?? false

  async function submitPassword() {
    if (newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters.")
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.")
      return
    }
    if (!mustChangeOnly && !currentPassword) {
      setPasswordError("Enter your current password.")
      return
    }
    const stored = await readDriverSession()
    if (!stored) {
      router.replace("/(auth)/login")
      return
    }
    setPasswordPending(true)
    setPasswordError(null)
    try {
      setDriverApiSession(stored.accessToken, stored.schoolCode)
      const result = await driverApi<{
        session: { accessToken: string; refreshToken: string; absoluteExpiresAt: string }
      }>("/v1/mobile/driver/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: mustChangeOnly ? undefined : currentPassword,
          newPassword,
          confirmPassword,
        }),
      })
      await saveDriverSession({
        ...stored,
        accessToken: result.session.accessToken,
        refreshToken: result.session.refreshToken,
        absoluteExpiresAt: result.session.absoluteExpiresAt,
      })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setShowPasswordForm(false)
      Toast.show({ type: "success", text1: "Password updated" })
    } catch (caught) {
      setPasswordError(toApiFailure(caught).message)
    } finally {
      setPasswordPending(false)
    }
  }

  async function confirmLogout() {
    setLogoutError(null)
    try {
      if (assignmentData?.activeTrip) {
        setLogoutError("End the active trip before logging out.")
        return
      }
      await logout()
    } catch (caught) {
      setLogoutError(caught instanceof Error ? caught.message : "Could not log out.")
    } finally {
      setLogoutConfirm(false)
    }
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={insets.top}
    >
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 32,
          paddingHorizontal: 16,
          gap: 16,
        }}
        refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        <Text className="text-xl font-semibold text-foreground">Profile</Text>

        <View className="items-center gap-3 rounded-2xl border border-border bg-card p-6">
          <DriverAvatar
            photoUrl={driverPhotoUrl}
            displayName={displayName}
            avatarSeed={user?.entityId}
            size={88}
          />
          <Text className="text-xl font-semibold text-foreground">{displayName}</Text>
          <Text className="text-sm text-muted-foreground">{user?.loginUsername ?? assignmentData?.driver?.mobile}</Text>
          <Text className="text-sm text-muted-foreground">{user?.schoolName}</Text>
        </View>

        <View className="rounded-2xl border border-border bg-card px-4 pb-2">
          <ProfileRow label="Full name" value={displayName} />
          <ProfileRow label="Mobile" value={user?.loginUsername ?? assignmentData?.driver?.mobile} />
          <ProfileRow label="School code" value={user?.schoolCode ?? assignmentData?.school?.code} />
          <ProfileRow
            label="Assigned vehicle"
            value={
              assignment
                ? `${assignment.vehicle.registrationNumber}${assignment.vehicle.vehicleName ? ` · ${assignment.vehicle.vehicleName}` : ""}`
                : null
            }
          />
          <ProfileRow label="Assigned route" value={assignment?.route.routeName} />
        </View>

        <View className="gap-3 rounded-2xl border border-border bg-card p-4">
          <Text className="text-base font-semibold text-foreground">Change password</Text>
          {showPasswordForm ? (
            <>
              {!mustChangeOnly ? (
                <TextField
                  label="Current password"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  secureTextEntry={!showCurrent}
                  rightAccessory={
                    <Pressable onPress={() => setShowCurrent((v) => !v)} className="p-2">
                      <Ionicons name={showCurrent ? "eye-off-outline" : "eye-outline"} size={20} color="#737373" />
                    </Pressable>
                  }
                />
              ) : null}
              <TextField
                label="New password"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNew}
                rightAccessory={
                  <Pressable onPress={() => setShowNew((v) => !v)} className="p-2">
                    <Ionicons name={showNew ? "eye-off-outline" : "eye-outline"} size={20} color="#737373" />
                  </Pressable>
                }
              />
              <TextField
                label="Confirm new password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirm}
                rightAccessory={
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showConfirm ? "Hide confirm password" : "Show confirm password"}
                    onPress={() => setShowConfirm((v) => !v)}
                    className="p-2"
                  >
                    <Ionicons name={showConfirm ? "eye-off-outline" : "eye-outline"} size={20} color="#737373" />
                  </Pressable>
                }
              />
              {passwordError ? <Text className="text-sm text-destructive">{passwordError}</Text> : null}
              <PrimaryButton label="Update password" onPress={() => void submitPassword()} loading={passwordPending} />
            </>
          ) : (
            <PrimaryButton label="Change password" onPress={() => setShowPasswordForm(true)} />
          )}
        </View>

        {logoutError ? <Text className="text-sm text-destructive">{logoutError}</Text> : null}
        <DestructiveButton
          label="Logout"
          icon={<Ionicons name="log-out-outline" size={20} color="#ffffff" />}
          onPress={() => setLogoutConfirm(true)}
        />
      </ScrollView>

      <ActionConfirmModal
        visible={logoutConfirm}
        title="Log out?"
        message={
          assignmentData?.activeTrip
            ? "An active trip is in progress. End the trip before logging out."
            : "You will need to sign in again to use the driver app."
        }
        confirmLabel="Log out"
        confirmTone="destructive"
        onConfirm={() => void confirmLogout()}
        onCancel={() => setLogoutConfirm(false)}
      />
    </KeyboardAvoidingView>
  )
}