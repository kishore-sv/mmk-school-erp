import { useCallback, useEffect, useMemo, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { formatDisplayDate, formatDisplayDateLong } from "../../lib/format-display-date"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { addDays, schoolToday } from "../../lib/timetable-dates"
import {
  createTeacherHomework,
  fetchTeacherHomeworkActiveYear,
  fetchTeacherHomeworkDaily,
  fetchTeacherHomeworkScopes,
  publishTeacherHomework,
} from "../../services/portal/homework-api"
import type { HomeworkItem, TeacherHomeworkScopes } from "../../types/homework"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState, ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { PrimaryButton } from "../ui/primary-button"
import { TextField } from "../ui/text-field"

export function TeacherHomeworkScreen({ showBack }: { showBack?: boolean }) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken, ready } = useAuth()
  const [date, setDate] = useState(schoolToday())
  const [academicYearId, setAcademicYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [scopes, setScopes] = useState<TeacherHomeworkScopes | null>(null)
  const [items, setItems] = useState<HomeworkItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [composing, setComposing] = useState(false)
  const [subjectId, setSubjectId] = useState("")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [saving, setSaving] = useState(false)

  const subjectOptions = useMemo(
    () => (sectionId ? scopes?.subjectsBySection[sectionId] ?? [] : []),
    [scopes, sectionId],
  )

  const bootstrap = useCallback(async () => {
    if (!user) return
    const token = getAccessToken()
    if (!token) return
    try {
      const year = await fetchTeacherHomeworkActiveYear(user.schoolCode, token)
      setAcademicYearId(year.academicYear.id)
      const scopeResult = await fetchTeacherHomeworkScopes(user.schoolCode, token, year.academicYear.id)
      setScopes(scopeResult)
      const first = scopeResult.sections[0]
      if (first) {
        setGradeId(first.gradeId)
        setSectionId(first.sectionId)
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Homework assignments could not be loaded.")
    }
  }, [user, getAccessToken])

  const loadDaily = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user || !academicYearId || !gradeId || !sectionId) {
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
        const result = await fetchTeacherHomeworkDaily(user.schoolCode, token, {
          academicYearId,
          gradeId,
          sectionId,
          date,
        })
        setItems(result.items)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Homework could not be loaded.")
        setItems([])
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, academicYearId, gradeId, sectionId, date],
  )

  useEffect(() => {
    if (!ready || !user) return
    void bootstrap()
  }, [bootstrap, ready, user])

  useEffect(() => {
    if (!ready) return
    void loadDaily()
  }, [loadDaily, ready])

  useEffect(() => {
    if (subjectOptions[0]) {
      setSubjectId(subjectOptions[0].id)
    }
  }, [subjectOptions])

  async function saveDraft() {
    if (!user || !academicYearId || !gradeId || !sectionId || !subjectId || !title.trim() || !description.trim()) {
      return
    }
    const token = getAccessToken()
    if (!token) return
    setSaving(true)
    try {
      await createTeacherHomework(user.schoolCode, token, {
        academicYearId,
        gradeId,
        sectionId,
        subjectId,
        title: title.trim(),
        description: description.trim(),
        homeworkDate: date,
        status: "draft",
      })
      setTitle("")
      setDescription("")
      setComposing(false)
      await loadDaily()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Homework could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  const sectionLabel = scopes?.sections.find((row) => row.sectionId === sectionId)?.label ?? "Section"

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Homework" showBack={showBack} right={null} />
      {error && !loading ? (
        <ErrorState message={error} onRetry={() => void loadDaily()} />
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 16 }}
          refreshControl={
            <PortalRefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true)
                void loadDaily({ silent: true })
              }}
            />
          }
        >
          {scopes && scopes.sections.length > 0 ? (
            <View className="gap-2">
              <Text className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Section</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {scopes.sections.map((row) => {
                  const selected = row.sectionId === sectionId
                  return (
                    <Pressable
                      key={row.sectionId}
                      onPress={() => {
                        setSectionId(row.sectionId)
                        setGradeId(row.gradeId)
                      }}
                      className={`rounded-full border px-3 py-2 ${selected ? "border-primary bg-primary/10" : "border-border bg-card"}`}
                    >
                      <Text className={`text-sm font-medium ${selected ? "text-primary" : "text-foreground"}`}>
                        {row.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </ScrollView>
              <Text className="text-sm text-muted-foreground">{sectionLabel}</Text>
            </View>
          ) : null}

          <View className="flex-row flex-wrap items-center gap-2">
            <Pressable
              onPress={() => setDate((current) => addDays(current, -1))}
              className="h-10 w-10 items-center justify-center rounded-full border border-border active:bg-muted"
            >
              <Ionicons name="chevron-back" size={22} color={PRIMARY_COLOR} />
            </Pressable>
            <Text className="min-w-[8rem] text-center text-sm font-medium text-foreground">{formatDisplayDate(date)}</Text>
            <Pressable
              onPress={() => setDate((current) => addDays(current, 1))}
              className="h-10 w-10 items-center justify-center rounded-full border border-border active:bg-muted"
            >
              <Ionicons name="chevron-forward" size={22} color={PRIMARY_COLOR} />
            </Pressable>
            <Pressable onPress={() => setDate(schoolToday())} className="rounded-full border border-border px-3 py-1.5 active:bg-muted">
              <Text className="text-xs font-medium text-foreground">Today</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => setComposing((value) => !value)}
            disabled={subjectOptions.length === 0}
            className="flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card py-3 active:bg-muted disabled:opacity-50"
          >
            <Ionicons name={composing ? "close" : "add"} size={20} color={PRIMARY_COLOR} />
            <Text className="font-medium text-foreground">{composing ? "Cancel" : "Add homework"}</Text>
          </Pressable>

          {composing ? (
            <View className="gap-3 rounded-2xl border border-border bg-card p-4">
              {subjectOptions.length > 1 ? (
                <View className="gap-2">
                  <Text className="text-sm font-medium text-foreground">Subject</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {subjectOptions.map((subject) => {
                      const selected = subject.id === subjectId
                      return (
                        <Pressable
                          key={subject.id}
                          onPress={() => setSubjectId(subject.id)}
                          className={`rounded-full border px-3 py-2 ${selected ? "border-primary bg-primary/10" : "border-border"}`}
                        >
                          <Text className={`text-xs font-medium ${selected ? "text-primary" : "text-foreground"}`}>
                            {subject.label}
                          </Text>
                        </Pressable>
                      )
                    })}
                  </ScrollView>
                </View>
              ) : null}
              <TextField label="Title" value={title} onChangeText={setTitle} placeholder="Homework title" />
              <TextField
                label="Instructions"
                value={description}
                onChangeText={setDescription}
                placeholder="What should students do?"
              />
              <PrimaryButton label={saving ? "Saving…" : "Save draft"} onPress={() => void saveDraft()} disabled={saving} />
            </View>
          ) : null}

          {loading && items.length === 0 ? (
            <View className="items-center py-12">
              <ActivityIndicator color={PRIMARY_COLOR} />
            </View>
          ) : items.length === 0 ? (
            <ScreenState
              illustration={require("../../assets/illustrations/no-content.png")}
              title="No homework for this day"
              description="Add subject-wise homework for your assigned sections."
            />
          ) : (
            <>
              <Text className="text-sm text-muted-foreground">{formatDisplayDateLong(date)}</Text>
              {items.map((item) => (
                <View key={item.id} className="rounded-2xl border border-border bg-card p-4">
                  <View className="flex-row items-start justify-between gap-2">
                    <Text className="flex-1 text-base font-semibold text-foreground">{item.subjectName}</Text>
                    {item.status === "draft" ? (
                      <View className="rounded-md border border-border bg-muted px-2 py-0.5">
                        <Text className="text-xs font-medium text-foreground">Draft</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text className="mt-2 font-medium text-foreground">{item.title}</Text>
                  <Text className="mt-1 text-sm leading-5 text-muted-foreground">{item.description}</Text>
                  {item.status === "draft" ? (
                    <Pressable
                      onPress={() =>
                        void (async () => {
                          const token = getAccessToken()
                          if (!user || !token) return
                          try {
                            await publishTeacherHomework(user.schoolCode, token, item.id)
                            await loadDaily()
                          } catch (caught) {
                            setError(caught instanceof Error ? caught.message : "Could not publish homework.")
                          }
                        })()
                      }
                      className="mt-3 self-start rounded-full bg-primary px-4 py-2 active:opacity-90"
                    >
                      <Text className="text-sm font-medium text-primary-foreground">Publish</Text>
                    </Pressable>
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