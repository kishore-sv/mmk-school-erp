import { useCallback, useEffect, useState } from "react"
import { useLocalSearchParams } from "expo-router"
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { formatDisplayDate, formatDisplayDateLong } from "../../lib/format-display-date"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { addDays, schoolToday } from "../../lib/timetable-dates"
import { fetchHomeworkAttachmentDownload, fetchHomeworkDaily } from "../../services/portal/homework-api"
import type { HomeworkDailyResponse } from "../../types/homework"
import type { PortalRole } from "../../types/portal"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState, ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"

export function HomeworkDailyScreen({
  showBack,
  role,
}: {
  showBack?: boolean
  role: Extract<PortalRole, "parent" | "student">
}) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken, ready } = useAuth()
  const searchParams = useLocalSearchParams<{ date?: string }>()
  const initialDate =
    typeof searchParams.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date)
      ? searchParams.date
      : schoolToday()
  const [date, setDate] = useState(initialDate)
  const [data, setData] = useState<HomeworkDailyResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedChildId = user?.selectedStudent?.studentId ?? null

  useEffect(() => {
    const fromParams = searchParams.date
    if (typeof fromParams === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fromParams) && fromParams !== date) {
      setDate(fromParams)
    }
  }, [searchParams.date, date])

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
        const result = await fetchHomeworkDaily(user.schoolCode, token, date)
        setData(result)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Homework could not be loaded.")
        setData(null)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, date, selectedChildId],
  )

  useEffect(() => {
    if (role === "parent") {
      setData(null)
    }
  }, [role, selectedChildId, date])

  useEffect(() => {
    if (!ready) return
    void load()
  }, [load, ready])

  const contextLine =
    role === "parent" && user?.selectedStudent
      ? [user.selectedStudent.displayName, user.selectedStudent.classLabel, user.selectedStudent.sectionLabel]
          .filter(Boolean)
          .join(" · ")
      : null

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Homework" showBack={showBack} right={role === "parent" ? undefined : null} />
      {error && !loading ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 16 }}
          refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true)
            void load({ silent: true })
          }} />}
        >
          {contextLine ? <Text className="text-sm text-muted-foreground">{contextLine}</Text> : null}

          <View className="flex-row flex-wrap items-center gap-2">
            <Pressable
              accessibilityRole="button"
              onPress={() => setDate((current) => addDays(current, -1))}
              className="h-10 w-10 items-center justify-center rounded-full border border-border active:bg-muted"
            >
              <Ionicons name="chevron-back" size={22} color={PRIMARY_COLOR} />
            </Pressable>
            <Text className="min-w-[8rem] text-center text-sm font-medium text-foreground">
              {formatDisplayDate(date)}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setDate((current) => addDays(current, 1))}
              className="h-10 w-10 items-center justify-center rounded-full border border-border active:bg-muted"
            >
              <Ionicons name="chevron-forward" size={22} color={PRIMARY_COLOR} />
            </Pressable>
            <Pressable onPress={() => setDate(schoolToday())} className="rounded-full border border-border px-3 py-1.5 active:bg-muted">
              <Text className="text-xs font-medium text-foreground">Today</Text>
            </Pressable>
          </View>

          {loading && !data ? (
            <View className="items-center py-12">
              <ActivityIndicator color={PRIMARY_COLOR} />
            </View>
          ) : !data || data.items.length === 0 ? (
            <ScreenState
              illustration={require("../../assets/illustrations/no-content.png")}
              title="No homework for this day"
              description="Published homework for this date will appear here, organised by subject."
            />
          ) : (
            <>
              <Text className="text-sm text-muted-foreground">{formatDisplayDateLong(data.date)}</Text>
              {data.items.map((item) => (
                <View key={item.id} className="rounded-2xl border border-border bg-card p-4">
                  <Text className="text-base font-semibold text-foreground">{item.subjectName}</Text>
                  {item.teacherName ? (
                    <Text className="mt-0.5 text-xs text-muted-foreground">Teacher · {item.teacherName}</Text>
                  ) : null}
                  <Text className="mt-2 font-medium text-foreground">{item.title}</Text>
                  <Text className="mt-1 text-sm leading-5 text-muted-foreground">{item.description}</Text>
                  {item.attachments.length > 0 ? (
                    <View className="mt-3 gap-2">
                      {item.attachments.map((attachment) => (
                        <Pressable
                          key={attachment.id}
                          accessibilityRole="button"
                          onPress={() =>
                            void (async () => {
                              const token = getAccessToken()
                              if (!user || !token) return
                              try {
                                const result = await fetchHomeworkAttachmentDownload(
                                  user.schoolCode,
                                  token,
                                  item.id,
                                  attachment.id,
                                )
                                await Linking.openURL(result.url)
                              } catch {
                                // Error toast could be added later
                              }
                            })()
                          }
                          className="flex-row items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 active:bg-muted"
                        >
                          <Ionicons name="document-attach-outline" size={18} color={PRIMARY_COLOR} />
                          <Text className="flex-1 text-sm text-foreground" numberOfLines={1}>
                            {attachment.displayName}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </View>
  )
}