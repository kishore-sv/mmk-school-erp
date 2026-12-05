import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from "react"
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native"
import { useScrollBottomPadding } from "../../lib/use-scroll-bottom-padding"
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { addDays, schoolToday, startOfWeek } from "../../lib/timetable-dates"
import { fetchPortalTimetableWeek } from "../../services/portal/timetable-api"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { asArray } from "../../lib/safe-collections"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import type {
  PortalPeriodOption,
  PortalRole,
  PortalTimetableCard,
  PortalTimetableDay,
  PortalTimetableWeek,
} from "../../types/portal"

const SUSPEND_LABELS: Record<string, string> = {
  teacher_unavailable: "Teacher unavailable",
  classroom_unavailable: "Classroom unavailable",
  school_event: "School event",
  examination: "Examination",
  administrative: "Administrative",
  other: "Other",
}

const AVATAR_BACKGROUNDS = ["#e9d5ff", "#fbcfe8", "#fed7aa", "#bfdbfe", "#bbf7d0", "#fde68a", "#ddd6fe"] as const

/** Matches min-w-[4.5rem] day chips + horizontal gap in the week strip. */
const DAY_CHIP_WIDTH = 72
const DAY_CHIP_GAP = 8
const DAY_STRIP_PADDING = 4

function scrollOffsetForDayIndex(index: number, dayCount: number, stripWidth: number): number {
  if (index < 0 || stripWidth <= 0 || dayCount === 0) return 0
  const stride = DAY_CHIP_WIDTH + DAY_CHIP_GAP
  const contentWidth = DAY_STRIP_PADDING * 2 + dayCount * DAY_CHIP_WIDTH + (dayCount - 1) * DAY_CHIP_GAP
  const itemStart = DAY_STRIP_PADDING + index * stride
  const itemEnd = itemStart + DAY_CHIP_WIDTH
  let scrollX = itemStart - (stripWidth - DAY_CHIP_WIDTH) / 2
  const maxScroll = Math.max(0, contentWidth - stripWidth)
  if (itemEnd - scrollX > stripWidth) {
    scrollX = itemEnd - stripWidth
  }
  if (itemStart < scrollX) {
    scrollX = itemStart
  }
  return Math.max(0, Math.min(maxScroll, scrollX))
}

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash
}

function avatarBackground(seed: string): string {
  return AVATAR_BACKGROUNDS[hashString(seed) % AVATAR_BACKGROUNDS.length]!
}

function monthDayLabel(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1))
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date).toUpperCase()
}

type ScheduleRow =
  | {
      key: string
      kind: "class"
      period: PortalPeriodOption
      card: PortalTimetableCard
    }
  | {
      key: string
      kind: "period_suspended"
      period: PortalPeriodOption
    }

function buildScheduleRows(day: PortalTimetableDay, periods: PortalPeriodOption[]): ScheduleRow[] {
  const sorted = [...periods].sort((a, b) => a.sortOrder - b.sortOrder)
  const rows: ScheduleRow[] = []
  const slots = asArray(day.slots)
  for (const period of sorted) {
    if (period.periodType !== "teaching") continue
    const slot = slots.find((item) => item.periodId === period.id)
    if (slot?.kind === "period_suspended") {
      rows.push({ key: `suspend:${day.date}:${period.id}`, kind: "period_suspended", period })
      continue
    }
    const cards = slot?.cards ?? []
    for (const card of cards) {
      rows.push({
        key: `${card.entryId}:${day.date}:${period.id}`,
        kind: "class",
        period,
        card,
      })
    }
  }
  return rows
}

function periodHourLabel(period: PortalPeriodOption): string {
  if (period.periodNumber != null) {
    return `hour ${period.periodNumber}`
  }
  return period.label
}

function suspensionFooter(card: PortalTimetableCard, periodSuspended: boolean): string | null {
  if (periodSuspended) return "Hour suspended"
  if (!card.suspended) return null
  if (card.suspensionReason) {
    return SUSPEND_LABELS[card.suspensionReason] ?? card.suspensionReason
  }
  return "Hour suspended"
}

function ScheduleRowView({
  row,
  role,
  onPress,
}: {
  row: ScheduleRow
  role: PortalRole
  onPress: () => void
}) {
  const period = row.period
  const periodSuspended = row.kind === "period_suspended"
  const card = row.kind === "class" ? row.card : null
  const dimmed = periodSuspended || Boolean(card?.suspended)

  const title = card
    ? `${card.subjectCode} - ${card.subjectName}`
    : `${period.label} (suspended)`
  const initial = card ? (card.subjectName.trim()[0] ?? "?").toUpperCase() : "—"
  const seed = card?.entryId ?? period.id
  const tag = card
    ? role === "teacher"
      ? card.classLabel
      : card.classLabel || card.teacherName
    : null
  const timeRange = card
    ? `${card.startTime} - ${card.endTime}`
    : `${period.startTime} - ${period.endTime}`
  const footer = card ? suspensionFooter(card, periodSuspended) : periodSuspended ? "Hour suspended" : null

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-stretch gap-3 border-b border-border py-4"
      style={dimmed ? { opacity: 0.55 } : undefined}
    >
      <View
        className="mt-0.5 h-11 w-11 items-center justify-center rounded-full"
        style={{ backgroundColor: avatarBackground(seed) }}
      >
        <Text className="text-base font-semibold text-foreground">{initial}</Text>
      </View>
      <View className="min-w-0 flex-1">
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {title}
        </Text>
        {tag ? (
          <View className="mt-1.5 flex-row flex-wrap gap-1.5">
            <View className="rounded-md border border-border bg-muted px-2 py-0.5">
              <Text className="text-xs text-foreground" numberOfLines={1}>
                {tag}
              </Text>
            </View>
            {role !== "teacher" && card ? (
              <View className="rounded-md border border-border bg-muted px-2 py-0.5">
                <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                  {card.teacherName}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
        <View className="mt-2 flex-row flex-wrap items-center gap-2">
          <Text className="text-sm font-medium text-foreground">{timeRange}</Text>
          <Text className="text-xs text-muted-foreground">{periodHourLabel(period)}</Text>
        </View>
        {card?.roomName ? (
          <View className="mt-1.5 flex-row items-center gap-1">
            <Ionicons name="location-outline" size={14} color="#737373" />
            <Text className="text-xs text-muted-foreground">{card.roomName}</Text>
          </View>
        ) : null}
        {footer ? <Text className="mt-2 text-xs text-muted-foreground">{footer}</Text> : null}
      </View>
      <View className="items-center justify-center pl-1">
        <Ionicons name="chevron-forward" size={20} color="#a3a3a3" />
      </View>
    </Pressable>
  )
}

type ScheduleDetailSelection = {
  row: ScheduleRow
  role: PortalRole
}

function DetailRow({ label, value }: { label: string; value: string }) {
  if (!value.trim()) return null
  return (
    <View className="gap-1">
      <Text className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</Text>
      <Text className="text-base text-foreground">{value}</Text>
    </View>
  )
}

function SchedulePeriodDetail({ selection }: { selection: ScheduleDetailSelection }) {
  const { row, role } = selection
  const period = row.period

  if (row.kind === "period_suspended") {
    return (
      <View className="gap-4">
        <Text className="text-sm text-muted-foreground">This teaching period is suspended for the day.</Text>
        <DetailRow label="Period" value={period.label} />
        <DetailRow label="Scheduled time" value={`${period.startTime} – ${period.endTime}`} />
      </View>
    )
  }

  const { card } = row
  const suspensionLabel = card.suspended
    ? card.suspensionReason
      ? (SUSPEND_LABELS[card.suspensionReason] ?? card.suspensionReason)
      : "Suspended"
    : "Scheduled"

  return (
    <View className="gap-4">
      <DetailRow label="Subject code" value={card.subjectCode} />
      {role === "teacher" ? (
        <DetailRow label="Class" value={card.classLabel ?? ""} />
      ) : (
        <>
          <DetailRow label="Teacher" value={card.teacherName ?? ""} />
          <DetailRow label="Class" value={card.classLabel ?? ""} />
        </>
      )}
      <DetailRow label="Time" value={`${card.startTime} – ${card.endTime}`} />
      <DetailRow label="Period" value={periodHourLabel(period)} />
      {card.roomName ? <DetailRow label="Room" value={card.roomName} /> : null}
      <DetailRow label="Status" value={suspensionLabel} />
    </View>
  )
}

export function TimetableScreen({
  title,
  role,
  subtitle,
}: {
  title: string
  role: PortalRole
  subtitle?: string
}) {
  const scrollBottomPadding = useScrollBottomPadding()
  const detailSheetRef = useRef<BottomSheetModal>(null)
  const dayStripRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const dayStripScrollAnimated = useRef(false)
  const [dayStripWidth, setDayStripWidth] = useState(0)
  const detailSnapPoints = useMemo(() => ["70%"], [])
  const { user, getAccessToken, ready } = useAuth()
  const [weekStart, setWeekStart] = useState(() => startOfWeek(schoolToday()))
  const [selectedDate, setSelectedDate] = useState(() => schoolToday())
  const [data, setData] = useState<PortalTimetableWeek | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")
  const [detailSelection, setDetailSelection] = useState<ScheduleDetailSelection | null>(null)

  const renderDetailBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
    ),
    [],
  )

  const openScheduleDetail = useCallback((row: ScheduleRow, role: PortalRole) => {
    setDetailSelection({ row, role })
    detailSheetRef.current?.present()
  }, [])

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setData(null)
        setLoading(false)
        return
      }
      const token = getAccessToken()
      if (!token) {
        setError("Sign in to view your timetable.")
        setLoading(false)
        return
      }
      if (!opts?.silent) setLoading(true)
      setError("")
      try {
        const result = await fetchPortalTimetableWeek(user.schoolCode, token, weekStart)
        const days = asArray(result.days)
        setData(result)
        setSelectedDate((current) =>
          days.some((day) => day.date === current) ? current : (days[0]?.date ?? current),
        )
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Timetable could not be loaded.")
        setData(null)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, weekStart, user?.selectedStudent?.studentId],
  )

  useEffect(() => {
    if (!ready) return
    void load()
  }, [load, ready])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load({ silent: true })
  }, [load])

  const days = data?.days ?? []
  const periods = data?.periods ?? []
  const selectedDay = days.find((d) => d.date === selectedDate) ?? days[0]
  const scheduleRows = useMemo(
    () => (selectedDay ? buildScheduleRows(selectedDay, periods) : []),
    [selectedDay, periods],
  )

  const contextSubtitle =
    role === "parent" && data?.contextLabel ? data.contextLabel : subtitle

  const scrollSelectedDayIntoView = useCallback(
    (animated: boolean) => {
      const index = days.findIndex((day) => day.date === selectedDate)
      if (index < 0 || dayStripWidth <= 0 || days.length === 0) return
      const x = scrollOffsetForDayIndex(index, days.length, dayStripWidth)
      dayStripRef.current?.scrollTo({ x, animated })
    },
    [days, selectedDate, dayStripWidth],
  )

  const runDayStripScroll = useCallback(
    (animated: boolean) => {
      scrollSelectedDayIntoView(animated)
      requestAnimationFrame(() => scrollSelectedDayIntoView(false))
    },
    [scrollSelectedDayIntoView],
  )

  useLayoutEffect(() => {
    const animated = dayStripScrollAnimated.current
    dayStripScrollAnimated.current = false
    runDayStripScroll(animated)
  }, [runDayStripScroll])

  useEffect(() => {
    if (loading || days.length === 0 || dayStripWidth <= 0) return
    runDayStripScroll(false)
  }, [loading, days.length, dayStripWidth, selectedDate, runDayStripScroll])

  function selectDay(date: string, animatedScroll = true) {
    dayStripScrollAnimated.current = animatedScroll
    setSelectedDate(date)
  }

  function shiftWeek(delta: number) {
    const nextStart = addDays(weekStart, delta)
    setWeekStart(nextStart)
    setSelectedDate((current) => {
      const next = addDays(current, delta)
      return next
    })
  }

  function goToday() {
    const today = schoolToday()
    dayStripScrollAnimated.current = true
    setWeekStart(startOfWeek(today))
    setSelectedDate(today)
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} right={role === "parent" ? undefined : null} />
      {contextSubtitle ? (
        <Text className="border-b border-border px-4 pb-3 text-sm text-muted-foreground">{contextSubtitle}</Text>
      ) : null}

      <View className="flex-row items-center gap-1 border-b border-border px-2 py-2">
        <Pressable
          accessibilityLabel="Previous week"
          onPress={() => shiftWeek(-7)}
          className="h-10 w-10 items-center justify-center"
        >
          <Ionicons name="chevron-back" size={20} color="#1447e6" />
        </Pressable>
        <View
          className="flex-1"
          onLayout={(event) => setDayStripWidth(event.nativeEvent.layout.width)}
        >
          <ScrollView
            ref={dayStripRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: DAY_CHIP_GAP, paddingHorizontal: DAY_STRIP_PADDING }}
            onContentSizeChange={() => runDayStripScroll(false)}
          >
          {days.map((day) => {
            const selected = day.date === selectedDay?.date
            return (
              <Pressable
                key={day.date}
                onPress={() => selectDay(day.date, true)}
                className={`min-w-[4.5rem] items-center rounded-xl px-3 py-2 ${selected ? "bg-primary" : "bg-transparent"}`}
              >
                <Text className={`text-[10px] font-semibold ${selected ? "text-primary-foreground" : "text-muted-foreground"}`}>
                  {monthDayLabel(day.date)}
                </Text>
                <Text className={`text-xs font-medium ${selected ? "text-primary-foreground" : "text-foreground"}`}>
                  {day.weekday.slice(0, 3).toUpperCase()}
                </Text>
                {day.isToday ? (
                  <View className={`mt-0.5 h-1 w-1 rounded-full ${selected ? "bg-primary-foreground" : "bg-primary"}`} />
                ) : null}
              </Pressable>
            )
          })}
          </ScrollView>
        </View>
        <Pressable
          accessibilityLabel="Next week"
          onPress={() => shiftWeek(7)}
          className="h-10 w-10 items-center justify-center"
        >
          <Ionicons name="chevron-forward" size={20} color="#1447e6" />
        </Pressable>
      </View>

      <Pressable onPress={goToday} className="self-end px-4 py-2">
        <Text className="text-sm font-medium text-primary">Today</Text>
      </Pressable>

      {loading && !data ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={PRIMARY_COLOR} />
        </View>
      ) : error ? (
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="Could not load timetable"
          description={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : !data || days.length === 0 ? (
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="No timetable yet"
          description="Your school may still be setting up the bell schedule or class assignments for this week."
        />
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
          refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text className="mb-2 text-2xl font-bold text-foreground">Schedules</Text>
          {data.academicYear?.name ? (
            <Text className="mb-3 text-xs text-muted-foreground">Academic year {data.academicYear.name}</Text>
          ) : null}

          {selectedDay?.holiday ? (
            <View className="mb-4 rounded-xl bg-accent px-4 py-3">
              <Text className="text-sm font-medium text-accent-foreground">Holiday · {selectedDay.holiday.title}</Text>
              {selectedDay.holiday.description ? (
                <Text className="mt-1 text-xs text-muted-foreground">{selectedDay.holiday.description}</Text>
              ) : null}
            </View>
          ) : scheduleRows.length === 0 ? (
            <Text className="py-8 text-center text-sm text-muted-foreground">No classes scheduled for this day.</Text>
          ) : (
            scheduleRows.map((row) => (
              <ScheduleRowView
                key={row.key}
                row={row}
                role={role}
                onPress={() => openScheduleDetail(row, role)}
              />
            ))
          )}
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
        onDismiss={() => setDetailSelection(null)}
      >
        <View className="border-b border-border px-4 pb-4">
          <View className="flex-row items-start justify-between gap-3">
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-semibold text-foreground" numberOfLines={2}>
                {detailSelection?.row.kind === "class"
                  ? detailSelection.row.card.subjectName
                  : (detailSelection?.row.period.label ?? "Period")}
              </Text>
              <Text className="mt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {detailSelection?.row.kind === "period_suspended"
                  ? "Suspended period"
                  : detailSelection?.row.card.suspended
                    ? "Class suspended"
                    : "Class period"}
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
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: scrollBottomPadding }}
        >
          {detailSelection ? <SchedulePeriodDetail selection={detailSelection} /> : null}
        </BottomSheetScrollView>
      </BottomSheetModal>
    </View>
  )
}