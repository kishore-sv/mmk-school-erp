import { memo, useCallback, useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useLocalSearchParams } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { useAcknowledgeModal } from "../../hooks/use-acknowledge-modal"
import {
  buildMarksDraftBody,
  formatMarksEntryWindow,
  MARKS_RESULT_STATUSES,
  marksResultStatusLabel,
  normalizeMarksInput,
} from "../../lib/marks-display"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import {
  fetchTeacherMarksSubmission,
  saveTeacherMarksDraft,
  submitTeacherMarks,
} from "../../services/portal/marks-api"
import type { MarksResultStatus, TeacherMarksStudentLine, TeacherMarksSubmission } from "../../types/marks"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { ActionConfirmModal } from "../ui/action-confirm-modal"
import { PrimaryButton } from "../ui/primary-button"
import { MarksWorkflowBadge } from "./marks-workflow-badge"

type StudentRowProps = {
  student: TeacherMarksStudentLine
  maxMarks: number
  editable: boolean
  onStatusChange: (enrollmentId: string, status: MarksResultStatus) => void
  onMarksChange: (enrollmentId: string, marksObtained: number | null) => void
}

const StudentMarksRow = memo(function StudentMarksRow({
  student,
  maxMarks,
  editable,
  onStatusChange,
  onMarksChange,
}: StudentRowProps) {
  const status = (student.status === "absent" || student.status === "exempt" ? student.status : "present") as MarksResultStatus
  const marksEnabled = editable && status === "present"

  return (
    <View className="rounded-2xl border border-border bg-card p-3">
      <View className="flex-row items-start gap-3">
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-semibold text-foreground" numberOfLines={2}>
            {student.studentName}
          </Text>
          <Text className="mt-0.5 text-xs text-muted-foreground">
            Roll {student.rollNumber?.trim() ? student.rollNumber : "—"}
          </Text>
        </View>
        <View className="w-[4.5rem]">
          {marksEnabled ? (
            <TextInput
              className="min-h-11 rounded-xl border border-input bg-background px-2 text-center text-base font-semibold text-foreground"
              value={student.marksObtained === null || student.marksObtained === undefined ? "" : String(student.marksObtained)}
              keyboardType={Platform.OS === "ios" ? "number-pad" : "numeric"}
              placeholder="—"
              placeholderTextColor="#a3a3a3"
              maxLength={4}
              selectTextOnFocus
              onChangeText={(raw) => onMarksChange(student.enrollmentId, normalizeMarksInput(raw, maxMarks))}
              onBlur={() => {
                if (student.marksObtained !== null && maxMarks > 0 && student.marksObtained > maxMarks) {
                  onMarksChange(student.enrollmentId, maxMarks)
                }
              }}
            />
          ) : (
            <View className="min-h-11 items-center justify-center rounded-xl bg-muted px-2">
              <Text className="text-sm font-medium text-muted-foreground">—</Text>
            </View>
          )}
          {maxMarks > 0 ? (
            <Text className="mt-1 text-center text-[10px] text-muted-foreground">/{maxMarks}</Text>
          ) : null}
        </View>
      </View>
      <View className="mt-2.5 flex-row gap-1.5">
        {MARKS_RESULT_STATUSES.map((option) => {
          const selected = status === option
          return (
            <Pressable
              key={option}
              disabled={!editable}
              onPress={() => onStatusChange(student.enrollmentId, option)}
              className={`flex-1 items-center rounded-lg border px-1 py-2 ${
                selected ? "border-primary bg-primary/10" : "border-border bg-background"
              } ${!editable ? "opacity-70" : "active:opacity-80"}`}
            >
              <Text className={`text-[11px] font-medium ${selected ? "text-primary" : "text-foreground"}`}>
                {marksResultStatusLabel(option)}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
})

export function TeacherMarksEntryScreen() {
  const insets = useSafeAreaInsets()
  const { submissionId } = useLocalSearchParams<{ submissionId: string }>()
  const { user, getAccessToken, ready } = useAuth()

  const [detail, setDetail] = useState<TeacherMarksSubmission | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false)
  const acknowledge = useAcknowledgeModal()

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user || !submissionId) {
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
        const result = await fetchTeacherMarksSubmission(user.schoolCode, token, submissionId)
        setDetail(result)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Marks sheet could not be loaded.")
        setDetail(null)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, submissionId],
  )

  useEffect(() => {
    if (!ready) return
    void load()
  }, [load, ready])

  const filteredStudents = useMemo(() => {
    if (!detail) return []
    const needle = query.trim().toLowerCase()
    if (!needle) return detail.students
    return detail.students.filter((student) => {
      const roll = student.rollNumber?.toLowerCase() ?? ""
      return student.studentName.toLowerCase().includes(needle) || roll.includes(needle)
    })
  }, [detail, query])

  const onStatusChange = useCallback((enrollmentId: string, status: MarksResultStatus) => {
    setDetail((current) => {
      if (!current) return current
      return {
        ...current,
        students: current.students.map((row) =>
          row.enrollmentId === enrollmentId
            ? {
                ...row,
                status,
                marksObtained: status === "present" ? row.marksObtained : null,
              }
            : row,
        ),
      }
    })
  }, [])

  const onMarksChange = useCallback((enrollmentId: string, marksObtained: number | null) => {
    setDetail((current) => {
      if (!current) return current
      return {
        ...current,
        students: current.students.map((row) =>
          row.enrollmentId === enrollmentId ? { ...row, status: "present", marksObtained } : row,
        ),
      }
    })
  }, [])

  const markAllPresent = useCallback(() => {
    setDetail((current) => {
      if (!current?.editable) return current
      return {
        ...current,
        students: current.students.map((row) => ({ ...row, status: "present" as const })),
      }
    })
  }, [])

  async function persistDraft(): Promise<TeacherMarksSubmission | null> {
    if (!detail?.editable || !user) return null
    const token = getAccessToken()
    if (!token) return null
    const saved = await saveTeacherMarksDraft(user.schoolCode, token, detail.submissionId, buildMarksDraftBody(detail))
    setDetail(saved)
    return saved
  }

  async function saveDraft() {
    if (!detail?.editable) return
    setSaving(true)
    try {
      await persistDraft()
      acknowledge.show("Draft saved", "Your marks are saved but not submitted for review yet.")
    } catch (caught) {
      acknowledge.show("Could not save", caught instanceof Error ? caught.message : "Please try again.")
    } finally {
      setSaving(false)
    }
  }

  function requestSubmitForReview() {
    if (!detail?.editable || !user) return
    setSubmitConfirmOpen(true)
  }

  async function confirmSubmitForReview() {
    if (!detail?.editable || !user) return
    setSubmitting(true)
    try {
      const token = getAccessToken()
      if (!token) return
      await saveTeacherMarksDraft(user.schoolCode, token, detail.submissionId, buildMarksDraftBody(detail))
      const submitted = await submitTeacherMarks(user.schoolCode, token, detail.submissionId)
      setDetail(submitted)
      setSubmitConfirmOpen(false)
      acknowledge.show("Marks submitted", "The school admin can now review and approve your submission.")
    } catch (caught) {
      setSubmitConfirmOpen(false)
      acknowledge.show("Could not submit", caught instanceof Error ? caught.message : "Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const headerMeta = detail ? (
    <View className="gap-3 border-b border-border px-4 pb-4 pt-3">
      <View className="flex-row items-start justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Text className="text-lg font-semibold text-foreground">{detail.subjectName}</Text>
          <Text className="mt-1 text-sm text-muted-foreground">
            {detail.examinationName}
            {detail.classLabel ? ` · ${detail.classLabel}` : ""}
          </Text>
          {detail.maxMarks > 0 ? (
            <Text className="mt-1 text-xs text-muted-foreground">Maximum marks: {detail.maxMarks}</Text>
          ) : null}
          {detail.marksEntryOpensAt && detail.marksEntryClosesAt ? (
            <Text className="mt-1 text-xs text-muted-foreground">
              Entry window: {formatMarksEntryWindow(detail.marksEntryOpensAt)} –{" "}
              {formatMarksEntryWindow(detail.marksEntryClosesAt)}
            </Text>
          ) : null}
          {detail.returnReason ? (
            <Text className="mt-2 text-xs font-medium text-amber-800">Returned: {detail.returnReason}</Text>
          ) : null}
        </View>
        <MarksWorkflowBadge value={detail.status} />
      </View>

      {detail.editable ? (
        <View className="flex-row flex-wrap gap-2">
          <Pressable
            onPress={markAllPresent}
            className="rounded-full border border-border px-3 py-2 active:bg-muted"
          >
            <Text className="text-xs font-medium text-foreground">Mark all present</Text>
          </Pressable>
        </View>
      ) : (
        <Text className="text-sm text-muted-foreground">
          This sheet is read-only. The school may return it for correction if changes are needed.
        </Text>
      )}

      {detail.students.length > 6 ? (
        <TextInput
          className="min-h-11 rounded-xl border border-input bg-background px-3 text-base text-foreground"
          value={query}
          onChangeText={setQuery}
          placeholder="Search name or roll number"
          placeholderTextColor="#737373"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
      ) : null}
    </View>
  ) : null

  return (
    <View className="flex-1 bg-background">
      <ActionConfirmModal
        visible={submitConfirmOpen}
        title="Submit for review?"
        message="The school admin will review this sheet. You may not be able to edit after submission unless it is returned."
        confirmLabel="Submit"
        cancelLabel="Cancel"
        loading={submitting}
        onCancel={() => {
          if (!submitting) {
            setSubmitConfirmOpen(false)
          }
        }}
        onConfirm={() => void confirmSubmitForReview()}
      />
      <ActionConfirmModal
        visible={acknowledge.visible}
        title={acknowledge.title}
        message={acknowledge.message}
        confirmLabel="OK"
        acknowledgeOnly
        onConfirm={acknowledge.dismiss}
        onCancel={acknowledge.dismiss}
      />
      <ScreenHeader title="Marks sheet" showBack />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        {error && !loading && !detail ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading && !detail ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={PRIMARY_COLOR} />
          </View>
        ) : !detail ? null : (
          <>
            <FlatList
              data={filteredStudents}
              keyExtractor={(item) => item.enrollmentId}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={12}
              maxToRenderPerBatch={16}
              windowSize={8}
              removeClippedSubviews={Platform.OS === "android"}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingBottom: detail.editable ? 120 : insets.bottom + 24,
                gap: 10,
                flexGrow: 1,
              }}
              refreshControl={
                <PortalRefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true)
                    void load({ silent: true })
                  }}
                />
              }
              ListHeaderComponent={headerMeta ?? undefined}
              ListEmptyComponent={
                <Text className="py-6 text-center text-sm text-muted-foreground">No students match your search.</Text>
              }
              renderItem={({ item }) => (
                <StudentMarksRow
                  student={item}
                  maxMarks={detail.maxMarks}
                  editable={detail.editable}
                  onStatusChange={onStatusChange}
                  onMarksChange={onMarksChange}
                />
              )}
            />

            {detail.editable ? (
              <View
                className="absolute bottom-0 left-0 right-0 border-t border-border bg-background px-4 pt-3"
                style={{ paddingBottom: insets.bottom + 12 }}
              >
                <View className="flex-row gap-3">
                  <Pressable
                    disabled={saving || submitting}
                    onPress={() => void saveDraft()}
                    className="min-h-12 flex-1 items-center justify-center rounded-xl border border-border bg-card active:opacity-90 disabled:opacity-50"
                  >
                    {saving ? (
                      <ActivityIndicator color={PRIMARY_COLOR} />
                    ) : (
                      <Text className="text-base font-semibold text-foreground">Save draft</Text>
                    )}
                  </Pressable>
                  <View className="min-h-12 flex-1">
                    <PrimaryButton
                      label="Submit"
                      onPress={() => requestSubmitForReview()}
                      disabled={saving || submitting}
                      loading={submitting}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </>
        )}
      </KeyboardAvoidingView>
    </View>
  )
}