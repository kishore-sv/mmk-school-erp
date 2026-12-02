import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { router } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { formatDisplayDate, formatDisplayDateLong } from "../../lib/format-display-date"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { fetchPortalDashboard } from "../../services/portal/dashboard-api"
import type { PortalCalendarEntry, PortalDashboardPayload, PortalRole } from "../../types/portal"
import { ChildSwitcherChip } from "../parent/child-switcher"
import { NotificationBellButton } from "../notifications/notification-bell-button"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { DashboardProfileCard, profileRouteForRole } from "./dashboard-profile-card"

type QuickLink = { title: string; href: string; description: string }

const QUICK_LINKS: Record<PortalRole, QuickLink[]> = {
  teacher: [
    { title: "School calendar", href: "/(teacher)/calendar", description: "Holidays and school events." },
    { title: "My timetable", href: "/(teacher)/(tabs)/timetable", description: "This week's teaching schedule." },
    { title: "Announcements", href: "/(teacher)/announcements", description: "School and platform messages." },
    { title: "My profile", href: "/(teacher)/profile", description: "Your staff profile details." },
  ],
  student: [
    { title: "School calendar", href: "/(student)/calendar", description: "Holidays and published events." },
    { title: "Timetable", href: "/(student)/(tabs)/timetable", description: "Your class periods for the week." },
    { title: "Announcements", href: "/(student)/announcements", description: "School and platform messages." },
    { title: "Profile", href: "/(student)/profile", description: "Your student record summary." },
  ],
  parent: [
    { title: "School calendar", href: "/(parent)/calendar", description: "Holidays and school events." },
    { title: "Timetable", href: "/(parent)/(tabs)/timetable", description: "Schedule for the selected child." },
    { title: "Announcements", href: "/(parent)/announcements", description: "School and platform messages." },
    { title: "Child profile", href: "/(parent)/profile", description: "Class and enrollment details." },
  ],
}

function KindBadge({ kind, label }: { kind: PortalCalendarEntry["kind"]; label: string }) {
  const isHoliday = kind === "holiday"
  return (
    <View className={`rounded-md px-2 py-0.5 ${isHoliday ? "bg-muted" : "border border-border"}`}>
      <Text className={`text-xs font-medium ${isHoliday ? "text-foreground" : "text-muted-foreground"}`}>
        {label}
      </Text>
    </View>
  )
}

export function PortalDashboardScreen({ role }: { role: PortalRole }) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken, ready } = useAuth()
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [dashboard, setDashboard] = useState<PortalDashboardPayload | null>(null)
  const [error, setError] = useState("")

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setDashboard(null)
        setLoading(false)
        return
      }
      const accessToken = getAccessToken()
      if (!accessToken) {
        setLoading(false)
        return
      }
      if (!opts?.silent) setLoading(true)
      setError("")
      try {
        const result = await fetchPortalDashboard(user.schoolCode, accessToken)
        setDashboard(result.dashboard)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Dashboard could not be loaded.")
        setDashboard(null)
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

  const profileHeading = role === "parent" ? "My child" : "My profile"
  const weekStart = dashboard?.weekRange?.split(" – ")[0]

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader
        title="Dashboard"
        right={
          <View className="flex-row items-center gap-1">
            {role === "parent" ? <ChildSwitcherChip /> : null}
            <NotificationBellButton role={role} />
          </View>
        }
      />
      {loading && !dashboard ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={PRIMARY_COLOR} />
        </View>
      ) : error ? (
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="Dashboard unavailable"
          description={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : !dashboard || !user ? (
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="Dashboard unavailable"
          description="Sign in again to load your overview."
        />
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingTop: 8, paddingBottom: insets.bottom + 24, gap: 20 }}
          refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text className="text-sm text-muted-foreground">{user.schoolName}</Text>

          <DashboardProfileCard
            card={dashboard.profileCard}
            heading={profileHeading}
            onPress={() => router.push(profileRouteForRole(dashboard.profileCard.role) as never)}
          />

          <View className="rounded-2xl border border-border bg-background p-4">
            <Text className="text-base font-semibold text-foreground">
              Today · {formatDisplayDateLong(dashboard.today)}
            </Text>
            {dashboard.weekRange && weekStart ? (
              <Text className="mt-1 text-xs text-muted-foreground">
                Week {formatDisplayDate(weekStart)} onward
              </Text>
            ) : null}
            <View className="mt-3 flex-row flex-wrap gap-2">
              {dashboard.todayHoliday ? (
                <View className="rounded-md bg-muted px-2.5 py-1">
                  <Text className="text-xs font-medium text-foreground">Holiday · {dashboard.todayHoliday.title}</Text>
                </View>
              ) : (
                <View className="rounded-md border border-border px-2.5 py-1">
                  <Text className="text-xs font-medium text-foreground">
                    {dashboard.todayClassCount} class period{dashboard.todayClassCount === 1 ? "" : "s"}
                  </Text>
                </View>
              )}
              {dashboard.todayEvents.map((event) => (
                <View key={event.id} className="rounded-md bg-muted px-2.5 py-1">
                  <Text className="text-xs font-medium text-foreground">Event · {event.title}</Text>
                </View>
              ))}
            </View>
          </View>

          <View className="gap-3">
            <Text className="text-sm font-medium text-foreground">Quick links</Text>
            <View className="gap-2">
              {QUICK_LINKS[role].map((link) => (
                <Pressable
                  key={link.href}
                  accessibilityRole="button"
                  onPress={() => router.push(link.href as never)}
                  className="rounded-xl border border-border bg-background p-4 active:bg-accent"
                >
                  <Text className="font-medium text-foreground">{link.title}</Text>
                  <Text className="mt-1 text-sm text-muted-foreground">{link.description}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="gap-3">
            <Text className="text-sm font-medium text-foreground">Upcoming on the school calendar</Text>
            {dashboard.upcomingCalendar.length === 0 ? (
              <Text className="text-sm text-muted-foreground">No upcoming holidays or events this month.</Text>
            ) : (
              <View className="overflow-hidden rounded-xl border border-border">
                {dashboard.upcomingCalendar.map((entry, index) => (
                  <View
                    key={entry.id}
                    className={`flex-row flex-wrap items-center justify-between gap-2 px-4 py-3 ${index > 0 ? "border-t border-border" : ""}`}
                  >
                    <View className="min-w-0 flex-1">
                      <Text className="text-sm font-medium text-foreground">{entry.title}</Text>
                      {entry.description ? (
                        <Text className="mt-0.5 text-xs text-muted-foreground" numberOfLines={2}>
                          {entry.description}
                        </Text>
                      ) : null}
                    </View>
                    <View className="shrink-0 items-end gap-1">
                      <KindBadge kind={entry.kind} label={entry.kind === "holiday" ? "Holiday" : "Event"} />
                      <Text className="text-xs text-muted-foreground">
                        {formatDisplayDate(entry.startDate)}
                        {entry.endDate !== entry.startDate ? ` – ${formatDisplayDate(entry.endDate)}` : ""}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  )
}