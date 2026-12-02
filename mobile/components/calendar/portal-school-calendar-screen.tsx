import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet"

import { useAuth } from "../../hooks/use-auth"
import {
  buildMonthGrid,
  CALENDAR_MONTHS,
  CALENDAR_WEEKDAYS,
  dayHasEvent,
  dayHasHoliday,
  entriesForDay,
  shiftCalendarMonth,
  sortDayEntries,
} from "../../lib/calendar-utils"
import { formatDisplayDate, formatDisplayDateLong } from "../../lib/format-display-date"
import { formatTime12h } from "../../lib/format-time"
import { schoolToday } from "../../lib/timetable-dates"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { fetchPortalCalendarMonth } from "../../services/portal/calendar-api"
import type { PortalCalendarEntry } from "../../types/portal"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"

const HOLIDAY_DAY_BG = "#ef4444"
const EVENT_ACCENT = "#0ea5e9"
const EVENT_CARD_COLORS = ["#3b82f6", "#22c55e", "#facc15", "#a855f7", "#14b8a6", "#f97316"] as const

function eventCardColor(entryId: string): string {
  let hash = 0
  for (let i = 0; i < entryId.length; i++) {
    hash = (hash * 31 + entryId.charCodeAt(i)) >>> 0
  }
  return EVENT_CARD_COLORS[hash % EVENT_CARD_COLORS.length]!
}

function entryTimeLabel(entry: PortalCalendarEntry): string {
  if (entry.allDay || entry.kind === "holiday") {
    return "All day"
  }
  if (entry.startTime && entry.endTime) {
    return `${formatTime12h(entry.startTime)} – ${formatTime12h(entry.endTime)}`
  }
  if (entry.startTime) {
    return formatTime12h(entry.startTime)
  }
  return "All day"
}

function CalendarEntryDetail({ entry }: { entry: PortalCalendarEntry }) {
  return (
    <View className="gap-3">
      <Text className="text-sm text-muted-foreground">{formatDisplayDateLong(entry.startDate)}</Text>
      {entry.endDate !== entry.startDate ? (
        <Text className="text-sm text-muted-foreground">Until {formatDisplayDate(entry.endDate)}</Text>
      ) : null}
      <Text className="text-sm text-foreground">{entryTimeLabel(entry)}</Text>
      {entry.description ? <Text className="text-sm text-muted-foreground">{entry.description}</Text> : null}
    </View>
  )
}

export function PortalSchoolCalendarScreen({ showBack }: { showBack?: boolean }) {
  const insets = useSafeAreaInsets()
  const detailSheetRef = useRef<BottomSheetModal>(null)
  const detailSnapPoints = useMemo(() => ["40%", "55%"], [])
  const { user, getAccessToken, ready } = useAuth()
  const todayIso = schoolToday()
  const todayParts = todayIso.split("-").map(Number)
  const initialYear = todayParts[0] ?? new Date().getFullYear()
  const initialMonth = todayParts[1] ?? new Date().getMonth() + 1

  const [year, setYear] = useState(initialYear)
  const [month, setMonth] = useState(initialMonth)
  const [selectedIso, setSelectedIso] = useState(todayIso)
  const [entries, setEntries] = useState<PortalCalendarEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [detailEntry, setDetailEntry] = useState<PortalCalendarEntry | null>(null)

  const renderDetailBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
    ),
    [],
  )

  const openEntryDetail = useCallback((entry: PortalCalendarEntry) => {
    setDetailEntry(entry)
    detailSheetRef.current?.present()
  }, [])

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setEntries([])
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
        const data = await fetchPortalCalendarMonth(user.schoolCode, token, year, month)
        setEntries(data.entries)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Calendar could not be loaded.")
        setEntries([])
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, year, month],
  )

  useEffect(() => {
    if (!ready) return
    void load()
  }, [ready, load])

  const grid = useMemo(() => buildMonthGrid(year, month), [year, month])

  const selectedEntries = useMemo(() => {
    if (!selectedIso) return []
    return sortDayEntries(entriesForDay(entries, selectedIso))
  }, [entries, selectedIso])

  function goToMonth(nextYear: number, nextMonth: number) {
    setYear(nextYear)
    setMonth(nextMonth)
    const prefix = `${nextYear}-${String(nextMonth).padStart(2, "0")}-`
    if (!selectedIso.startsWith(prefix)) {
      const day = Number(selectedIso.slice(8, 10)) || 1
      const daysInMonth = new Date(nextYear, nextMonth, 0).getDate()
      const clamped = Math.min(day, daysInMonth)
      setSelectedIso(`${prefix}${String(clamped).padStart(2, "0")}`)
    }
  }

  function shiftMonth(delta: number) {
    const next = shiftCalendarMonth(year, month, delta)
    goToMonth(next.year, next.month)
  }

  function goToday() {
    const [y, m, d] = schoolToday().split("-").map(Number)
    if (!y || !m || !d) return
    setYear(y)
    setMonth(m)
    setSelectedIso(schoolToday())
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="School calendar" showBack={showBack} />
      {error && !loading ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={() => {
            setRefreshing(true)
            void load({ silent: true })
          }} />}
        >
          <View className="px-4 pt-4">
            <Text className="text-sm text-muted-foreground">Holidays and events published by your school.</Text>

            <View className="mt-4 flex-row items-center justify-between">
              <Pressable
                accessibilityLabel="Previous month"
                onPress={() => shiftMonth(-1)}
                className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
              >
                <Ionicons name="chevron-back" size={22} color={PRIMARY_COLOR} />
              </Pressable>
              <View className="items-center">
                <Text className="text-2xl font-semibold text-foreground">{CALENDAR_MONTHS[month - 1]}</Text>
                <Text className="text-sm text-muted-foreground">{year}</Text>
              </View>
              <Pressable
                accessibilityLabel="Next month"
                onPress={() => shiftMonth(1)}
                className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
              >
                <Ionicons name="chevron-forward" size={22} color={PRIMARY_COLOR} />
              </Pressable>
            </View>

            <Pressable onPress={goToday} className="mt-2 self-center rounded-full border border-border px-3 py-1 active:bg-muted">
              <Text className="text-xs font-medium text-foreground">Today</Text>
            </Pressable>

            <View className="mt-4 flex-row flex-wrap gap-4">
              <View className="flex-row items-center gap-2">
                <View className="h-3 w-3 rounded-full" style={{ backgroundColor: HOLIDAY_DAY_BG }} />
                <Text className="text-xs text-muted-foreground">Holiday</Text>
              </View>
              <View className="flex-row items-center gap-2">
                <View className="h-3 w-3 rounded-full" style={{ backgroundColor: EVENT_ACCENT }} />
                <Text className="text-xs text-muted-foreground">Event</Text>
              </View>
              <View className="flex-row items-center gap-2">
                <View className="h-3 w-3 rounded-full" style={{ backgroundColor: "#16a34a" }} />
                <Text className="text-xs text-muted-foreground">Selected</Text>
              </View>
            </View>

            {loading ? (
              <View className="items-center py-16">
                <ActivityIndicator color={PRIMARY_COLOR} />
              </View>
            ) : (
              <>
                <View className="mt-4 flex-row">
                  {CALENDAR_WEEKDAYS.map((label) => (
                    <View key={label} className="flex-1 items-center py-2">
                      <Text className="text-xs font-semibold uppercase text-muted-foreground">{label}</Text>
                    </View>
                  ))}
                </View>

                <View className="flex-row flex-wrap">
                  {grid.map((cell, index) => {
                    if (!cell.iso || cell.day == null) {
                      return <View key={`pad-${index}`} className="w-[14.28%] items-center py-2" />
                    }
                    const isToday = cell.iso === todayIso
                    const isSelected = cell.iso === selectedIso
                    const holiday = dayHasHoliday(entries, cell.iso)
                    const hasEvent = dayHasEvent(entries, cell.iso)

                    let circleBg = "#e5e7eb"
                    let textColor = "#171717"
                    if (isSelected) {
                      circleBg = "#16a34a"
                      textColor = "#ffffff"
                    } else if (holiday) {
                      circleBg = HOLIDAY_DAY_BG
                      textColor = "#ffffff"
                    } else if (hasEvent) {
                      circleBg = EVENT_ACCENT
                      textColor = "#ffffff"
                    }

                    return (
                      <Pressable
                        key={cell.iso}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => setSelectedIso(cell.iso!)}
                        className="w-[14.28%] items-center py-2"
                      >
                        <View
                          className="h-9 w-9 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: circleBg,
                            borderWidth: isToday && !isSelected ? 2 : 0,
                            borderColor: PRIMARY_COLOR,
                          }}
                        >
                          <Text className="text-sm font-medium" style={{ color: textColor }}>
                            {cell.day}
                          </Text>
                        </View>
                      </Pressable>
                    )
                  })}
                </View>
              </>
            )}
          </View>

          <View className="mt-6 border-t border-border px-4 pt-5">
            <Text className="text-base font-semibold text-foreground">Daily schedule</Text>
            <Text className="mt-1 text-sm text-muted-foreground">{formatDisplayDateLong(selectedIso)}</Text>

            {!loading && selectedEntries.length === 0 ? (
              <Text className="mt-4 text-sm text-muted-foreground">No holidays or events on this day.</Text>
            ) : (
              <View className="mt-4 gap-3">
                {selectedEntries.map((entry) => {
                  const isHoliday = entry.kind === "holiday"
                  const bg = isHoliday ? HOLIDAY_DAY_BG : eventCardColor(entry.id)
                  const time = entryTimeLabel(entry)
                  return (
                    <Pressable
                      key={`${entry.id}-${selectedIso}`}
                      onPress={() => openEntryDetail(entry)}
                      className="overflow-hidden rounded-2xl active:opacity-90"
                      style={{ backgroundColor: bg }}
                    >
                      <View className="flex-row">
                        <View className="w-16 justify-center border-r border-white/20 px-2 py-3">
                          <Text className="text-center text-xs font-semibold text-white">{time.split(" – ")[0]}</Text>
                        </View>
                        <View className="min-w-0 flex-1 px-3 py-3">
                          <Text className="text-xs font-medium uppercase text-white/80">
                            {isHoliday ? "Holiday" : "Event"}
                          </Text>
                          <Text className="mt-0.5 text-sm font-semibold text-white">{entry.title}</Text>
                          {time !== "All day" ? (
                            <Text className="mt-1 text-xs text-white/90">{time}</Text>
                          ) : null}
                        </View>
                      </View>
                    </Pressable>
                  )
                })}
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <BottomSheetModal
        ref={detailSheetRef}
        index={0}
        snapPoints={detailSnapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        backdropComponent={renderDetailBackdrop}
        backgroundStyle={{ backgroundColor: "#ffffff" }}
        handleIndicatorStyle={{ backgroundColor: "rgba(115, 115, 115, 0.4)" }}
        onDismiss={() => setDetailEntry(null)}
      >
        <View className="border-b border-border px-4 pb-4">
          <View className="flex-row items-start justify-between gap-3">
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-semibold text-foreground" numberOfLines={2}>
                {detailEntry?.title ?? ""}
              </Text>
              <Text className="mt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {detailEntry?.kind === "holiday" ? "Holiday" : "Special event"}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={() => detailSheetRef.current?.dismiss()}
              className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted"
            >
              <Ionicons name="close" size={19} color="#737373" />
            </Pressable>
          </View>
        </View>
        <BottomSheetScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: insets.bottom + 24 }}
        >
          {detailEntry ? <CalendarEntryDetail entry={detailEntry} /> : null}
        </BottomSheetScrollView>
      </BottomSheetModal>
    </View>
  )
}