import { useCallback, useEffect, useMemo, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { useScrollBottomPadding } from "../../lib/use-scroll-bottom-padding"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { buildAttendanceMonthCells, monthCursorFromToday, shiftAttendanceMonth } from "../../lib/attendance-utils"
import { attendanceStatusColors, attendanceStatusLabels } from "../../lib/attendance-status-styles"
import { CALENDAR_MONTHS, CALENDAR_WEEKDAYS } from "../../lib/calendar-utils"
import { formatDisplayDateLong } from "../../lib/format-display-date"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { schoolToday } from "../../lib/timetable-dates"
import { fetchPortalAttendanceMonth } from "../../services/portal/attendance-api"
import type { PortalAttendanceDay } from "../../types/attendance"
import type { PortalRole } from "../../types/portal"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState, ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { AttendanceStatusBadge } from "./attendance-status-badge"
import { AttendanceYearProgressRing } from "./attendance-year-progress-ring"

function SummaryChip({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <View className="min-w-[4.5rem] rounded-xl border border-border bg-card px-3 py-2">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="text-lg font-semibold tabular-nums text-foreground" style={accent ? { color: accent } : undefined}>
        {value}
      </Text>
    </View>
  )
}

function dayMarkerColor(day: PortalAttendanceDay): string | null {
  if (day.isHoliday) return "#ef4444"
  if (!day.isWorkingDay) return "#a3a3a3"
  if (day.status) return attendanceStatusColors[day.status]
  return null
}

function dayLabel(day: PortalAttendanceDay): string {
  if (day.isHoliday) return day.holidayTitle ? `Holiday · ${day.holidayTitle}` : "Holiday"
  if (!day.isWorkingDay) return "Week off"
  if (day.status) return attendanceStatusLabels[day.status]
  return "Not marked"
}

export function StudentAttendanceScreen({
  title,
  role,
  subtitle,
}: {
  title: string
  role: Extract<PortalRole, "parent" | "student">
  subtitle?: string
}) {
  const scrollBottomPadding = useScrollBottomPadding()
  const { user, getAccessToken, ready } = useAuth()
  const [cursor, setCursor] = useState(monthCursorFromToday)
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchPortalAttendanceMonth>> | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedIso, setSelectedIso] = useState(() => schoolToday())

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
        const result = await fetchPortalAttendanceMonth(user.schoolCode, token, cursor.year, cursor.month)
        setData(result)
        const prefix = `${cursor.year}-${String(cursor.month).padStart(2, "0")}-`
        setSelectedIso((current) => (current.startsWith(prefix) ? current : `${prefix}01`))
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Attendance could not be loaded.")
        setData(null)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, cursor.year, cursor.month, user?.selectedStudent?.studentId],
  )

  useEffect(() => {
    if (!ready) return
    void load()
  }, [load, ready])

  const calendarCells = useMemo(() => (data ? buildAttendanceMonthCells(data.days) : []), [data])

  const selectedDay = useMemo(() => data?.days.find((day) => day.date === selectedIso) ?? null, [data, selectedIso])

  const contextSubtitle = role === "parent" && data?.contextLabel ? data.contextLabel : subtitle

  const presentTotal = (data?.summary.present ?? 0) + (data?.summary.half_day ?? 0)

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} right={role === "parent" ? undefined : null} />
      {error && !loading ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
          refreshControl={
            <PortalRefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true)
                void load({ silent: true })
              }}
            />
          }
        >
          <View className="px-4 pt-3">
            {contextSubtitle ? <Text className="text-sm text-muted-foreground">{contextSubtitle}</Text> : null}

            <View className="mt-4 flex-row items-center justify-between">
              <Pressable
                accessibilityLabel="Previous month"
                onPress={() => setCursor((current) => shiftAttendanceMonth(current.year, current.month, -1))}
                className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
              >
                <Ionicons name="chevron-back" size={22} color={PRIMARY_COLOR} />
              </Pressable>
              <View className="items-center">
                <Text className="text-xl font-semibold text-foreground">
                  {CALENDAR_MONTHS[cursor.month - 1]} {cursor.year}
                </Text>
                {data ? (
                  <Text className="mt-0.5 text-center text-sm text-muted-foreground">
                    {data.student.displayName}
                    {data.student.rollNumber ? ` · Roll ${data.student.rollNumber}` : ""}
                  </Text>
                ) : null}
              </View>
              <Pressable
                accessibilityLabel="Next month"
                onPress={() => setCursor((current) => shiftAttendanceMonth(current.year, current.month, 1))}
                className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
              >
                <Ionicons name="chevron-forward" size={22} color={PRIMARY_COLOR} />
              </Pressable>
            </View>

            <Pressable
              onPress={() => setCursor(monthCursorFromToday())}
              className="mt-2 self-center rounded-full bg-primary border border-border px-3 py-1 active:bg-primary/50"
            >
              <Text className="text-xs font-medium text-primary-foreground">This month</Text>
            </Pressable>

            {loading ? (
              <View className="items-center py-16">
                <ActivityIndicator color={PRIMARY_COLOR} />
              </View>
            ) : !data ? (
              <View className="py-8">
                <ScreenState
                  title="No attendance data"
                  description="Try another month or check back later."
                />
              </View>
            ) : (
              <>
                <View className="mt-4 items-center rounded-xl border border-border bg-muted/30 px-4 py-6">
                  <Text className="text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Academic year · {data.yearSummary.academicYearName || data.academicYear.name}
                  </Text>
                  <View className="mt-3">
                    <AttendanceYearProgressRing percent={data.yearSummary.percent} />
                  </View>
                  
                  <Text className="mt-3 text-sm text-foreground">
                    <Text className="text-muted-foreground">Total present: </Text>
                    <Text className="font-semibold tabular-nums">{data.yearSummary.present}</Text>
                  </Text>
                  <Text className="mt-1 text-sm text-foreground">
                    <Text className="text-muted-foreground">Total absent: </Text>
                    <Text className="font-semibold tabular-nums">{data.yearSummary.absent}</Text>
                  </Text>
                  <Text className="mt-1 text-sm text-foreground">
                    <Text className="text-muted-foreground">Total classes: </Text>
                    <Text className="font-semibold tabular-nums">{data.yearSummary.totalClasses}</Text>
                  </Text>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4" contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
                  <SummaryChip label="Present" value={presentTotal} accent="#22c55e" />
                  <SummaryChip label="Absent" value={data.summary.absent} accent="#ef4444" />
                  <SummaryChip label="Late" value={data.summary.late} accent="#f59e0b" />
                  <SummaryChip label="Leave" value={data.summary.leave} />
                  <SummaryChip label="Excused" value={data.summary.excused} />
                  {/* <SummaryChip label="Unmarked" value={data.summary.unmarked} /> */}
                  <SummaryChip label="Holidays" value={data.summary.holiday} />
                  <SummaryChip label="Week-offs" value={data.summary.nonWorking} />
                </ScrollView>

                <View className="mt-4 flex-row">
                  {CALENDAR_WEEKDAYS.map((label) => (
                    <View key={label} className="flex-1 items-center py-1">
                      <Text className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</Text>
                    </View>
                  ))}
                </View>

                <View className="flex-row flex-wrap">
                  {calendarCells.map((day, index) => {
                    if (!day) {
                      return <View key={`pad-${index}`} className="w-[14.28%] items-center py-1.5" />
                    }
                    const dayNum = Number(day.date.slice(8, 10))
                    const isSelected = day.date === selectedIso
                    const isToday = day.date === schoolToday()
                    const marker = dayMarkerColor(day)

                    return (
                      <Pressable
                        key={day.date}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => setSelectedIso(day.date)}
                        className="w-[14.28%] items-center py-1.5"
                      >
                        <View
                          className={`h-9 w-9 items-center justify-center rounded-full ${isSelected ? "border-2 border-primary" : ""}`}
                          style={
                            isSelected
                              ? { backgroundColor: "#1447e622" }
                              : isToday
                                ? { backgroundColor: "#e5e7eb" }
                                : undefined
                          }
                        >
                          <Text className="text-sm font-medium text-foreground">{dayNum}</Text>
                        </View>
                        {marker ? (
                          <View className="mt-0.5 h-1.5 w-1.5 rounded-full" style={{ backgroundColor: marker }} />
                        ) : (
                          <View className="mt-0.5 h-1.5 w-1.5" />
                        )}
                      </Pressable>
                    )
                  })}
                </View>

                {selectedDay ? (
                  <View className="mt-4 rounded-xl border border-border bg-card p-4">
                    <Text className="text-sm font-medium text-foreground">{formatDisplayDateLong(selectedDay.date)}</Text>
                    <Text className="mt-2 text-sm text-muted-foreground">{dayLabel(selectedDay)}</Text>
                    {selectedDay.status ? (
                      <View className="mt-2">
                        <AttendanceStatusBadge value={selectedDay.status} />
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {/* Daily log — hidden in favor of academic-year attendance ring; kept for reference.
                <Text className="mb-2 mt-6 text-sm font-semibold text-foreground">Daily log</Text>
                <View className="overflow-hidden rounded-xl border border-border">
                  {data.days
                    .filter((day) => day.isWorkingDay && !day.isHoliday)
                    .slice()
                    .reverse()
                    .map((day, index) => (
                      <View
                        key={day.date}
                        className={`flex-row items-center justify-between gap-3 px-3 py-3 ${index > 0 ? "border-t border-border" : ""}`}
                      >
                        <Text className="text-sm text-foreground">{formatDisplayDate(day.date)}</Text>
                        {day.status ? (
                          <AttendanceStatusBadge value={day.status} compact />
                        ) : (
                          <Text className="text-sm text-muted-foreground">Not marked</Text>
                        )}
                      </View>
                    ))}
                </View>
                */}
              </>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  )
}