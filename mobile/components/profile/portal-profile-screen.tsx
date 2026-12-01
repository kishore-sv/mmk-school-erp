import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useAuth } from "../../hooks/use-auth"
import { formatDisplayDate } from "../../lib/format-display-date"
import { fetchPortalProfile } from "../../services/portal/profile-api"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { PhotoAvatar } from "../ui/photo-avatar"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import type { PortalProfilePayload } from "../../types/portal"

function ProfileRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value?.trim()) {
    return null
  }
  return (
    <View className="border-b border-border py-3.5">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="mt-1 text-base font-medium text-foreground">{value}</Text>
    </View>
  )
}

function ProfileHero({
  name,
  subtitle,
  photoUrl,
}: {
  name: string
  subtitle: string
  photoUrl: string | null
}) {
  return (
    <View className="flex-row items-center gap-4 border-b border-border pb-4">
      <PhotoAvatar photoUrl={photoUrl} name={name} size={72} />
      <View className="min-w-0 flex-1">
        <Text className="text-xl font-semibold text-foreground" numberOfLines={2}>
          {name}
        </Text>
        <Text className="mt-1 text-sm text-muted-foreground" numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
    </View>
  )
}

function ProfileDetails({ profile }: { profile: PortalProfilePayload }) {
  if (profile.role === "teacher") {
    return (
      <>
        <ProfileRow label="Staff number" value={profile.staffNumber} />
        <ProfileRow label="Department" value={profile.departmentName} />
        <ProfileRow label="Work email" value={profile.workEmail} />
        <ProfileRow label="Work phone" value={profile.workPhone} />
        <ProfileRow label="Portal sign-in" value={profile.loginUsername} />
        <ProfileRow label="Qualification" value={profile.qualification} />
        <ProfileRow label="Specialization" value={profile.specialization} />
      </>
    )
  }

  if (profile.role === "student") {
    return (
      <>
        <ProfileRow
          label="Class"
          value={[profile.classLabel, profile.sectionLabel].filter(Boolean).join(" · ") || null}
        />
        <ProfileRow label="Academic year" value={profile.academicYearName} />
        <ProfileRow label="Roll number" value={profile.rollNumber} />
        <ProfileRow label="Student number" value={profile.studentNumber} />
        <ProfileRow label="Admission number" value={profile.admissionNumber} />
        <ProfileRow label="Date of birth" value={formatDisplayDate(profile.dateOfBirth)} />
        <ProfileRow label="Gender" value={profile.gender} />
        <ProfileRow label="Portal sign-in" value={profile.loginUsername} />
      </>
    )
  }

  const child = profile.child
  return (
    <>
      <ProfileRow
        label="Class"
        value={[child.classLabel, child.sectionLabel].filter(Boolean).join(" · ") || null}
      />
      <ProfileRow label="Academic year" value={child.academicYearName} />
      <ProfileRow label="Roll number" value={child.rollNumber} />
      <ProfileRow label="Student number" value={child.studentNumber} />
      <ProfileRow label="Admission number" value={child.admissionNumber} />
      <ProfileRow label="Date of birth" value={formatDisplayDate(child.dateOfBirth)} />
      <ProfileRow label="Gender" value={child.gender} />
      <ProfileRow label="Parent sign-in" value={profile.loginUsername} />
    </>
  )
}

function profileHero(profile: PortalProfilePayload): { name: string; subtitle: string; photoUrl: string | null } {
  if (profile.role === "teacher") {
    return {
      name: profile.displayName,
      subtitle: profile.designation,
      photoUrl: profile.photoUrl,
    }
  }
  if (profile.role === "student") {
    return {
      name: profile.displayName,
      subtitle: profile.academicYearName,
      photoUrl: profile.photoUrl,
    }
  }
  return {
    name: profile.child.displayName,
    subtitle: `${profile.parentDisplayName} · Parent account`,
    photoUrl: profile.child.photoUrl,
  }
}

export function PortalProfileScreen({
  title,
  description,
  showBack,
}: {
  title: string
  description: string
  showBack?: boolean
}) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken, ready } = useAuth()
  const [profile, setProfile] = useState<PortalProfilePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setProfile(null)
        setLoading(false)
        return
      }
      const token = getAccessToken()
      if (!token) {
        setError("Sign in to view your profile.")
        setLoading(false)
        return
      }
      if (!opts?.silent) setLoading(true)
      setError("")
      try {
        const result = await fetchPortalProfile(user.schoolCode, token)
        setProfile(result.profile)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Profile could not be loaded.")
        setProfile(null)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, user?.selectedStudent?.studentId],
  )

  useEffect(() => {
    if (!ready) return
    void load()
  }, [load, ready])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load({ silent: true })
  }, [load])

  const hero = profile ? profileHero(profile) : null
  const showChildSwitcher = user?.role === "parent"

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} showBack={showBack} right={showChildSwitcher ? undefined : null} />
      {loading && !profile ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={PRIMARY_COLOR} />
        </View>
      ) : error ? (
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="Profile unavailable"
          description={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : !profile || !hero ? (
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="Profile unavailable"
          description="We could not load profile details for this account."
        />
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 24 }}
          refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text className="text-sm text-muted-foreground">{description}</Text>
          <View className="mt-4 rounded-2xl border border-border bg-background p-4">
            <ProfileHero name={hero.name} subtitle={hero.subtitle} photoUrl={hero.photoUrl} />
            <View className="pt-1">
              <ProfileDetails profile={profile} />
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  )
}