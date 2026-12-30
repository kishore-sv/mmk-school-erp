import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { useScrollBottomPadding } from "../../lib/use-scroll-bottom-padding"
import { Ionicons } from "@expo/vector-icons"
import { useRouter } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { useSchoolFeatures } from "../../hooks/use-school-features"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { fetchTeacherClasses } from "../../services/portal/classes-api"
import type { TeacherClassesResponse } from "../../types/classes"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState, ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"

export function TeacherClassesScreen() {
  const scrollBottomPadding = useScrollBottomPadding()
  const router = useRouter()
  const { isLinkEnabled } = useSchoolFeatures("teacher")
  const { user, getAccessToken, ready } = useAuth()
  const [data, setData] = useState<TeacherClassesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setData(null)
        setLoading(false)
        return
      }
      const token = getAccessToken()
      if (!token) {
        setLoading(false)
        return
      }
      if (!opts?.silent) setLoading(true)
      setError(null)
      try {
        const result = await fetchTeacherClasses(user.schoolCode, token)
        setData(result)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Your class assignments could not be loaded.")
        setData(null)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken],
  )

  useEffect(() => {
    if (!ready) return
    void load()
  }, [load, ready])

  if (!ready || (loading && !data && !error)) {
    return (
      <View className="bg-background" style={{ flex: 1 }}>
        <ScreenHeader title="My classes" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={PRIMARY_COLOR} />
        </View>
      </View>
    )
  }

  if (error && !data) {
    return (
      <View className="bg-background" style={{ flex: 1 }}>
        <ScreenHeader title="My classes" />
        <ErrorState message={error} onRetry={() => void load()} />
      </View>
    )
  }

  const classes = data?.classes ?? []

  return (
    <View className="bg-background" style={{ flex: 1 }}>
      <ScreenHeader title="My classes" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 16, paddingHorizontal: 16, paddingBottom: scrollBottomPadding }}
        refreshControl={
          <PortalRefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true)
            void load({ silent: true })
          }} />
        }
      >
        {data?.academicYear.name ? (
          <Text className="text-sm text-muted-foreground">{data.academicYear.name}</Text>
        ) : null}

        {classes.length === 0 ? (
          <ScreenState
            illustration={require("../../assets/illustrations/no-content.png")}
            title="No classes assigned yet"
            description="When your school admin links you to sections and subjects, they will appear here."
          />
        ) : (
          classes.map((item) => (
            <View key={item.sectionId} className="rounded-2xl border border-border bg-card p-4">
              <View className="mb-2 flex-row flex-wrap items-start justify-between gap-2">
                <Text className="flex-1 text-lg font-semibold text-foreground">{item.label}</Text>
                {item.isClassTeacher ? (
                  <View className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5">
                    <Text className="text-xs font-medium text-primary">Class teacher</Text>
                  </View>
                ) : null}
              </View>
              <Text className="mb-3 text-sm text-muted-foreground">
                {item.studentCount === 1 ? "1 student enrolled" : `${item.studentCount} students enrolled`}
              </Text>

              <Text className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Your subjects
              </Text>
              {item.subjects.length === 0 ? (
                <Text className="mb-3 text-sm text-muted-foreground">No subject assignments for this section.</Text>
              ) : (
                <View className="mb-3 flex-row flex-wrap gap-2">
                  {item.subjects.map((subject) => (
                    <View key={subject.id} className="rounded-lg bg-muted px-2.5 py-1">
                      <Text className="text-sm text-foreground">{subject.label}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View className="flex-row flex-wrap gap-2">
                {item.isClassTeacher && isLinkEnabled("/(teacher)/(tabs)/attendance") ? (
                  <Pressable
                    className="flex-row items-center gap-1.5 rounded-xl border border-border px-3 py-2"
                    onPress={() => router.push("/(teacher)/(tabs)/attendance")}
                  >
                    <Ionicons name="checkbox-outline" size={16} color={PRIMARY_COLOR} />
                    <Text className="text-sm font-medium text-foreground">Attendance</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  )
}