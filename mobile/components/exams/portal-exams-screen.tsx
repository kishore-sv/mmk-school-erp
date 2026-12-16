import { useCallback, useEffect, useMemo, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import {
  examResultStatusColors,
  formatExamResultStatus,
  subjectMarksLine,
} from "../../lib/exam-results-display"
import { formatDisplayDate, formatDisplayDateTime } from "../../lib/format-display-date"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { fetchPortalExamReportCard, fetchPortalExamResults } from "../../services/portal/exams-api"
import type { PortalExamReportCard, PortalExamResultSummary, PortalExamResultsList } from "../../types/exams"
import type { PortalRole } from "../../types/portal"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState, ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { ExamResultStatusBadge } from "./exam-result-status-badge"
import { ExamScheduleMobilePanel } from "./exam-schedule-mobile-panel"

type ExamSection = "results" | "timetable" | "hall-ticket"

function parseExamSection(value: string | null | undefined): ExamSection {
  if (value === "timetable" || value === "hall-ticket" || value === "results") {
    return value
  }
  return "results"
}

function StudentContextCard({ list }: { list: PortalExamResultsList }) {
  const classLine = [list.student.classLabel, list.student.sectionLabel].filter(Boolean).join(" · ")
  return (
    <View className="rounded-2xl border border-border bg-card p-4">
      <Text className="text-base font-semibold text-foreground">{list.student.displayName}</Text>
      <View className="mt-1 flex-row flex-wrap gap-x-2 gap-y-0.5">
        {list.student.rollNumber ? (
          <Text className="text-sm text-muted-foreground">Roll {list.student.rollNumber}</Text>
        ) : null}
        {classLine ? <Text className="text-sm text-muted-foreground">{classLine}</Text> : null}
      </View>
      {list.academicYearName ? (
        <Text className="mt-2 text-xs text-muted-foreground">Academic year {list.academicYearName}</Text>
      ) : null}
    </View>
  )
}

function ReportCardSummary({ card }: { card: PortalExamReportCard }) {
  return (
    <View className="gap-3 rounded-2xl border border-border bg-muted/30 p-4">
      <View className="flex-row flex-wrap items-center gap-2">
        <ExamResultStatusBadge value={card.student.resultStatus} />
        {card.student.grade ? (
          <View className="rounded-full bg-primary/10 px-2.5 py-1">
            <Text className="text-xs font-medium text-primary">Grade {card.student.grade}</Text>
          </View>
        ) : null}
      </View>
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="text-sm text-muted-foreground">Overall</Text>
        <Text className="text-2xl font-semibold tabular-nums text-foreground">
          {card.student.percentage.toFixed(2)}%
        </Text>
      </View>
      <Text className="text-sm tabular-nums text-muted-foreground">
        {card.student.totalObtained} / {card.student.totalMax} marks
      </Text>
      <Text className="text-xs text-muted-foreground">
        {card.gradeName} {card.sectionName} · Published {formatDisplayDateTime(card.publishedAt)}
      </Text>
    </View>
  )
}

function SubjectMarksList({ card }: { card: PortalExamReportCard }) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-foreground">Subject-wise marks</Text>
      {card.student.subjects.map((subject) => {
        const line = subjectMarksLine(subject)
        return (
          <View
            key={subject.subjectName}
            className="flex-row items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-3"
          >
            <Text className="min-w-0 flex-1 text-sm font-medium text-foreground" numberOfLines={2}>
              {subject.subjectName}
            </Text>
            <View className="items-end">
              <Text className="text-sm font-semibold tabular-nums text-foreground">{line.primary}</Text>
              {line.secondary ? (
                <Text className="text-xs tabular-nums text-muted-foreground">{line.secondary}</Text>
              ) : null}
            </View>
          </View>
        )
      })}
    </View>
  )
}

function ExamListItem({
  item,
  selected,
  expanded,
  onSelect,
  reportCard,
  detailLoading,
  detailError,
}: {
  item: PortalExamResultSummary
  selected: boolean
  expanded: boolean
  onSelect: () => void
  reportCard: PortalExamReportCard | null
  detailLoading: boolean
  detailError: string | null
}) {
  const statusColors = examResultStatusColors(item.resultStatus)

  return (
    <View className={`overflow-hidden rounded-2xl border bg-card ${selected ? "border-primary" : "border-border"}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected, expanded }}
        onPress={onSelect}
        className="px-4 py-3.5 active:bg-muted/50"
      >
        <View className="flex-row items-start justify-between gap-2">
          <View className="min-w-0 flex-1 gap-1">
            <Text className="text-base font-semibold text-foreground" numberOfLines={2}>
              {item.examinationName}
            </Text>
            <Text className="text-xs text-muted-foreground">
              Published {formatDisplayDate(item.publishedAt.slice(0, 10))}
              {item.grade ? ` · Grade ${item.grade}` : ""}
            </Text>
          </View>
          <View className="items-end gap-1">
            <Text className="text-lg font-semibold tabular-nums text-foreground">{item.percentage.toFixed(1)}%</Text>
            <View
              className="rounded-full border px-2 py-0.5"
              style={{ borderColor: statusColors.border, backgroundColor: statusColors.background }}
            >
              <Text className="text-[10px] font-medium capitalize" style={{ color: statusColors.text }}>
                {formatExamResultStatus(item.resultStatus)}
              </Text>
            </View>
          </View>
        </View>
        <View className="mt-2 flex-row items-center justify-end gap-1">
          <Text className="text-xs font-medium text-primary">{expanded ? "Hide details" : "View report card"}</Text>
          <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={16} color={PRIMARY_COLOR} />
        </View>
      </Pressable>

      {expanded ? (
        <View className="gap-4 border-t border-border px-4 pb-4 pt-3">
          {detailLoading ? (
            <View className="items-center py-6">
              <ActivityIndicator color={PRIMARY_COLOR} />
            </View>
          ) : detailError ? (
            <Text className="text-center text-sm text-destructive">{detailError}</Text>
          ) : reportCard ? (
            <>
              <ReportCardSummary card={reportCard} />
              <SubjectMarksList card={reportCard} />
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

export function PortalExamsScreen({
  role,
  showBack,
  initialExaminationId,
  initialTab,
  subtitle,
}: {
  role: Extract<PortalRole, "parent" | "student">
  showBack?: boolean
  initialExaminationId?: string | null
  initialTab?: string | null
  subtitle?: string
}) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken, ready } = useAuth()
  const [list, setList] = useState<PortalExamResultsList | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [reportCard, setReportCard] = useState<PortalExamReportCard | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [section, setSection] = useState<ExamSection>(() => parseExamSection(initialTab))

  const selectedChildId = user?.selectedStudent?.studentId ?? null

  const pickInitialSelection = useCallback(
    (items: PortalExamResultSummary[]) => {
      const trimmed = initialExaminationId?.trim()
      if (trimmed && items.some((item) => item.examinationId === trimmed)) {
        return trimmed
      }
      return items[0]?.examinationId ?? null
    },
    [initialExaminationId],
  )

  const loadDetail = useCallback(
    async (examinationId: string) => {
      if (!user) return
      const token = getAccessToken()
      if (!token) return
      setDetailLoading(true)
      setDetailError(null)
      try {
        const result = await fetchPortalExamReportCard(user.schoolCode, token, examinationId)
        setReportCard(result)
      } catch (caught) {
        setReportCard(null)
        setDetailError(caught instanceof Error ? caught.message : "Report card could not be loaded.")
      } finally {
        setDetailLoading(false)
      }
    },
    [user, getAccessToken],
  )

  const loadList = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setList(null)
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
      setReportCard(null)
      setDetailError(null)
      try {
        const result = await fetchPortalExamResults(user.schoolCode, token)
        setList(result)
        const nextId = pickInitialSelection(result.items)
        setSelectedId(nextId)
        setExpandedId(nextId)
        if (nextId) {
          void loadDetail(nextId)
        }
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Exam results could not be loaded.")
        setList(null)
        setSelectedId(null)
        setExpandedId(null)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, pickInitialSelection, loadDetail, selectedChildId],
  )

  useEffect(() => {
    if (!ready) return
    void loadList()
  }, [loadList, ready])

  useEffect(() => {
    setSection(parseExamSection(initialTab))
  }, [initialTab])

  const contextSubtitle = useMemo(() => {
    if (role === "parent" && list?.contextLabel) {
      return list.contextLabel
    }
    return subtitle
  }, [role, list?.contextLabel, subtitle])

  const onExamPress = (examinationId: string) => {
    if (expandedId === examinationId) {
      setExpandedId(null)
      setReportCard(null)
      setDetailError(null)
      return
    }
    setSelectedId(examinationId)
    setExpandedId(examinationId)
    setReportCard(null)
    void loadDetail(examinationId)
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Exams & results" showBack={showBack} right={role === "parent" ? undefined : null} />
      {error && !loading ? (
        <ErrorState message={error} onRetry={() => void loadList()} />
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 14 }}
          refreshControl={
            <PortalRefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true)
                void loadList({ silent: true })
              }}
            />
          }
        >
          {contextSubtitle ? <Text className="text-sm text-muted-foreground">{contextSubtitle}</Text> : null}

          <View className="flex-row flex-wrap gap-2">
            {(
              [
                ["results", "Results"],
                ["timetable", "Timetable"],
                ["hall-ticket", "Hall ticket"],
              ] as const
            ).map(([key, label]) => (
              <Pressable
                key={key}
                onPress={() => setSection(key)}
                className={`rounded-full border px-3 py-1.5 ${section === key ? "border-primary bg-primary/10" : "border-border bg-card"}`}
              >
                <Text className="text-xs font-medium text-foreground">{label}</Text>
              </Pressable>
            ))}
          </View>

          {section !== "results" && user?.schoolCode ? (
            <ExamScheduleMobilePanel
              mode={section === "timetable" ? "timetable" : "hall-ticket"}
              schoolCode={user.schoolCode}
              accessToken={getAccessToken() ?? ""}
              initialExaminationId={initialExaminationId ?? undefined}
            />
          ) : null}

          {section !== "results" ? null : loading && !list ? (
            <View className="items-center py-16">
              <ActivityIndicator color={PRIMARY_COLOR} />
            </View>
          ) : !list || list.items.length === 0 ? (
            <ScreenState
              illustration={require("../../assets/illustrations/no-content.png")}
              title="No published results yet"
              description="When the school publishes examination results for the current year, they will appear here. Draft marks are never shown."
            />
          ) : (
            <>
              <StudentContextCard list={list} />
              <Text className="text-sm text-muted-foreground">
                {list.items.length} published examination{list.items.length === 1 ? "" : "s"}
              </Text>
              <View className="gap-3">
                {list.items.map((item) => (
                  <ExamListItem
                    key={item.examinationId}
                    item={item}
                    selected={selectedId === item.examinationId}
                    expanded={expandedId === item.examinationId}
                    onSelect={() => onExamPress(item.examinationId)}
                    reportCard={expandedId === item.examinationId ? reportCard : null}
                    detailLoading={expandedId === item.examinationId && detailLoading}
                    detailError={expandedId === item.examinationId ? detailError : null}
                  />
                ))}
              </View>
            </>
          )}
        </ScrollView>
      )}
    </View>
  )
}