import { useCallback, useEffect, useState } from "react"
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native"
import { useScrollBottomPadding } from "../../lib/use-scroll-bottom-padding"
import { Picker } from "@react-native-picker/picker"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { useAcknowledgeModal } from "../../hooks/use-acknowledge-modal"
import { ATTENDANCE_STATUS_OPTIONS, attendanceStatusLabels } from "../../lib/attendance-status-styles"
import { formatDisplayDateLong } from "../../lib/format-display-date"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { addDays, schoolToday } from "../../lib/timetable-dates"
import {
  fetchClassTeacherRegister,
  fetchClassTeacherSections,
  saveClassTeacherRegister,
  submitClassTeacherRegister,
} from "../../services/portal/attendance-api"
import type {
  AttendanceDayContext,
  AttendanceRecordStatus,
  AttendanceSession,
  ClassTeacherSectionsResponse,
  StudentRegisterRow,
} from "../../types/attendance"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState, ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { ActionConfirmModal } from "../ui/action-confirm-modal"
import { PrimaryButton } from "../ui/primary-button"
import { AttendanceStatusBadge } from "./attendance-status-badge"

export function TeacherAttendanceScreen() {
  const scrollBottomPadding = useScrollBottomPadding()
  const { user, getAccessToken, ready } = useAuth()

  const [meta, setMeta] = useState<ClassTeacherSectionsResponse | null>(null)
  const [sectionId, setSectionId] = useState("")
  const [date, setDate] = useState(() => schoolToday())
  const [context, setContext] = useState<AttendanceDayContext | null>(null)
  const [session, setSession] = useState<AttendanceSession | null>(null)
  const [students, setStudents] = useState<StudentRegisterRow[]>([])
  const [sectionLabel, setSectionLabel] = useState("")
  const [loadingMeta, setLoadingMeta] = useState(true)
  const [loadingRegister, setLoadingRegister] = useState(false)
  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const acknowledge = useAcknowledgeModal()

  const readOnly = !context?.canMarkAttendance || session?.status === "submitted"

  const loadMeta = useCallback(async () => {
    if (!user) {
      setMeta(null)
      setLoadingMeta(false)
      return
    }
    const token = getAccessToken()
    if (!token) {
      setLoadingMeta(false)
      return
    }
    setLoadingMeta(true)
    setError(null)
    try {
      const result = await fetchClassTeacherSections(user.schoolCode, token)
      setMeta(result)
      setSectionId((current) => current || result.sections[0]?.sectionId || "")
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load your class assignments.")
      setMeta(null)
    } finally {
      setLoadingMeta(false)
    }
  }, [user, getAccessToken])

  const loadRegister = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user || !sectionId) {
        return
      }
      const token = getAccessToken()
      if (!token) return
      if (!opts?.silent) setLoadingRegister(true)
      setError(null)
      try {
        const result = await fetchClassTeacherRegister(user.schoolCode, token, sectionId, date)
        setContext(result.context)
        setSession(result.session)
        setStudents(result.students)
        setSectionLabel(result.section.label)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not load the attendance register.")
      } finally {
        setLoadingRegister(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken, sectionId, date],
  )

  useEffect(() => {
    if (!ready) return
    void loadMeta()
  }, [loadMeta, ready])

  useEffect(() => {
    if (!sectionId) return
    void loadRegister()
  }, [loadRegister, sectionId, date])

  async function saveRegister(submit: boolean) {
    if (!meta?.academicYear.id || !sectionId || !user) return
    const token = getAccessToken()
    if (!token) return
    setSaving(true)
    try {
      const body = {
        academicYearId: meta.academicYear.id,
        sectionId,
        date,
        records: students.map((student) => ({
          enrollmentId: student.enrollmentId,
          status: student.status,
        })),
      }
      const saved = await saveClassTeacherRegister(user.schoolCode, token, body)
      if (submit) {
        const submitted = await submitClassTeacherRegister(user.schoolCode, token, {
          academicYearId: meta.academicYear.id,
          sectionId,
          date,
        })
        setSession(submitted.session)
        setStudents(submitted.students)
        setContext(submitted.context)
        acknowledge.show("Submitted", "Student attendance submitted for the day.")
      } else {
        if (saved.session) setSession(saved.session)
        setStudents(saved.students)
        setContext(saved.context)
        acknowledge.show("Saved", "Attendance saved as draft.")
      }
    } catch (caught) {
      acknowledge.show(
        submit ? "Could not submit" : "Could not save",
        caught instanceof Error ? caught.message : "Please try again.",
      )
    } finally {
      setSaving(false)
    }
  }

  function markAllPresent() {
    setStudents((rows) => rows.map((row) => ({ ...row, status: "present" as const })))
  }

  function onStatusChange(enrollmentId: string, status: AttendanceRecordStatus) {
    setStudents((rows) => rows.map((row) => (row.enrollmentId === enrollmentId ? { ...row, status } : row)))
  }

  return (
    <View className="flex-1 bg-background">
      <ActionConfirmModal
        visible={acknowledge.visible}
        title={acknowledge.title}
        message={acknowledge.message}
        confirmLabel="OK"
        acknowledgeOnly
        onConfirm={acknowledge.dismiss}
        onCancel={acknowledge.dismiss}
      />
      <ScreenHeader title="Attendance" right={null} />
      {error && !loadingMeta && !loadingRegister && !meta ? (
        <ErrorState message={error} onRetry={() => void loadMeta()} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
          refreshControl={
            <PortalRefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true)
                void loadRegister({ silent: true })
              }}
            />
          }
        >
          <View className="px-4 pt-3">
            <Text className="text-sm text-muted-foreground">
              Mark daily attendance for the class where you are the assigned class teacher.
            </Text>

            {loadingMeta ? (
              <View className="items-center py-12">
                <ActivityIndicator color={PRIMARY_COLOR} />
              </View>
            ) : meta && meta.sections.length === 0 ? (
              <View className="mt-6">
                <ScreenState
                  title="No class to mark"
                  description="Ask your school admin to assign you as class teacher for a section."
                />
              </View>
            ) : (
              <>
                <Text className="mt-4 text-sm font-medium text-foreground">Class section</Text>
                <View className="mt-1.5 overflow-hidden rounded-xl border border-input bg-background">
                  <Picker
                    enabled={!loadingMeta && (meta?.sections.length ?? 0) > 0}
                    selectedValue={sectionId}
                    onValueChange={(value) => {
                      if (typeof value === "string" && value) setSectionId(value)
                    }}
                    dropdownIconColor="#737373"
                    style={Platform.OS === "ios" ? { height: 48 } : { height: 48, color: "#0a0a0a" }}
                  >
                    <Picker.Item label="Select section" value="" color="#737373" />
                    {(meta?.sections ?? []).map((section) => (
                      <Picker.Item key={section.sectionId} label={section.label} value={section.sectionId} color="#0a0a0a" />
                    ))}
                  </Picker>
                </View>

                <Text className="mt-4 text-sm font-medium text-foreground">Date</Text>
                <View className="mt-1.5 flex-row items-center justify-between rounded-xl border border-border bg-card px-2 py-2">
                  <Pressable
                    accessibilityLabel="Previous day"
                    onPress={() => setDate((current) => addDays(current, -1))}
                    className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
                  >
                    <Ionicons name="chevron-back" size={22} color={PRIMARY_COLOR} />
                  </Pressable>
                  <View className="flex-1 items-center px-2">
                    <Text className="text-center text-sm font-semibold text-foreground">{formatDisplayDateLong(date)}</Text>
                    <Pressable onPress={() => setDate(schoolToday())} className="mt-1">
                      <Text className="text-xs font-medium text-primary">Today</Text>
                    </Pressable>
                  </View>
                  <Pressable
                    accessibilityLabel="Next day"
                    onPress={() => setDate((current) => addDays(current, 1))}
                    className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
                  >
                    <Ionicons name="chevron-forward" size={22} color={PRIMARY_COLOR} />
                  </Pressable>
                </View>

                {sectionId && context ? (
                  <View className="mt-4 rounded-xl border border-border bg-card p-4">
                    <Text className="font-medium text-foreground">{sectionLabel || "Register"}</Text>
                    {context.blockReason ? (
                      <Text className="mt-2 text-sm text-destructive">{context.blockReason}</Text>
                    ) : (
                      <Text className="mt-2 text-sm text-muted-foreground">
                        Register status: {session?.status ?? "not started"}
                        {session?.status === "submitted" ? " (read-only)" : ""}
                      </Text>
                    )}
                    <View className="mt-3 flex-row flex-wrap gap-2">
                      <Pressable
                        disabled={readOnly || students.length === 0}
                        onPress={markAllPresent}
                        className="rounded-full border border-border px-3 py-2 active:bg-muted disabled:opacity-50"
                      >
                        <Text className="text-xs font-medium text-foreground">Mark all present</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {!sectionId ? (
                  <View className="mt-6">
                    <ScreenState title="Choose a section" description="Pick a class section and date to open the register." />
                  </View>
                ) : loadingRegister ? (
                  <View className="items-center py-12">
                    <ActivityIndicator color={PRIMARY_COLOR} />
                  </View>
                ) : students.length === 0 ? (
                  <Text className="mt-4 text-sm text-muted-foreground">No students are on this register yet.</Text>
                ) : (
                  <View className="mt-4 gap-3">
                    {students.map((student) => (
                      <View key={student.enrollmentId} className="rounded-xl border border-border bg-card p-3">
                        <Text className="font-medium text-foreground">{student.displayName}</Text>
                        <Text className="text-xs text-muted-foreground">Roll {student.rollNumber}</Text>
                        <View className="mt-2 overflow-hidden rounded-lg border border-input bg-background">
                          <Picker
                            enabled={!readOnly}
                            selectedValue={student.status}
                            onValueChange={(value) => onStatusChange(student.enrollmentId, value as AttendanceRecordStatus)}
                            dropdownIconColor="#737373"
                            style={Platform.OS === "ios" ? { height: 44 } : { height: 44, color: "#0a0a0a" }}
                          >
                            {ATTENDANCE_STATUS_OPTIONS.map((status) => (
                              <Picker.Item
                                key={status}
                                label={attendanceStatusLabels[status]}
                                value={status}
                                color="#0a0a0a"
                              />
                            ))}
                          </Picker>
                        </View>
                        <View className="mt-2">
                          <AttendanceStatusBadge value={student.status} compact />
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {sectionId && students.length > 0 && !readOnly ? (
                  <View className="mt-6 gap-3">
                    <PrimaryButton
                      label="Save draft"
                      onPress={() => void saveRegister(false)}
                      disabled={saving}
                      loading={saving}
                    />
                    <PrimaryButton
                      label="Save & submit"
                      onPress={() => void saveRegister(true)}
                      disabled={saving}
                      loading={saving}
                    />
                  </View>
                ) : null}
              </>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  )
}