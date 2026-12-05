import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { useScrollBottomPadding } from "../../lib/use-scroll-bottom-padding"
import { router } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { formatDisplayDate, formatDisplayDateLong } from "../../lib/format-display-date"
import { calendarKindBackground } from "../../lib/calendar-display"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { fetchPortalDashboard } from "../../services/portal/dashboard-api"
import type { PortalCalendarEntry, PortalDashboardPayload, PortalRole } from "../../types/portal"
import { ChildSwitcherChip } from "../parent/child-switcher"
import { NotificationBellButton } from "../notifications/notification-bell-button"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { DashboardProfileCard, profileRouteForRole } from "./dashboard-profile-card"
import { DashboardQuickAccess } from "./dashboard-quick-access"
import { DashboardSchoolCard } from "./dashboard-school-card"

function CalendarKindChip({
  kind,
  label,
  entryId,
}: {
  kind: PortalCalendarEntry["kind"]
  label: string
  entryId: string
}) {
  return (
    <View className="rounded-md px-2 py-0.5" style={{ backgroundColor: calendarKindBackground(kind, entryId) }}>
      <Text className="text-xs font-semibold text-white">{label}</Text>
    </View>
  )
}

function TodayCalendarChip({
  kind,
  title,
  entryId,
}: {
  kind: "holiday" | "event"
  title: string
  entryId: string
}) {
  const prefix = kind === "holiday" ? "Holiday" : "Event"
  const backgroundColor =
    kind === "holiday" ? calendarKindBackground("holiday", entryId) : calendarKindBackground("event", entryId)
  return (
    <View className="rounded-md px-2.5 py-1" style={{ backgroundColor }}>
      <Text className="text-xs font-medium text-white">
        {prefix} · {title}
      </Text>
    </View>
  )
}

export function PortalDashboardScreen({ role }: { role: PortalRole }) {
  const scrollBottomPadding = useScrollBottomPadding()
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
    <View className="bg-background" style={{ flex: 1 }}>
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
          className="px-4"
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: scrollBottomPadding, gap: 20 }}
          refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <DashboardSchoolCard schoolName={user.schoolName} schoolLogoUrl={user.schoolLogoUrl} />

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
                <TodayCalendarChip kind="holiday" entryId={dashboard.todayHoliday.id} title={dashboard.todayHoliday.title} />
              ) : (
                <View className="rounded-md border border-border px-2.5 py-1">
                  <Text className="text-xs font-medium text-foreground">
                    {dashboard.todayClassCount} class period{dashboard.todayClassCount === 1 ? "" : "s"}
                  </Text>
                </View>
              )}
              {dashboard.todayEvents.map((event) => (
                <TodayCalendarChip key={event.id} kind="event" entryId={event.id} title={event.title} />
              ))}
            </View>
          </View>

          <DashboardQuickAccess role={role} />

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
                      <CalendarKindChip
                        kind={entry.kind}
                        entryId={entry.id}
                        label={entry.kind === "holiday" ? "Holiday" : "Event"}
                      />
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