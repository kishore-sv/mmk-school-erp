import { ActivityIndicator, Text, View } from "react-native"
import { useSharedValue } from "react-native-reanimated"

import { InitialGradientAvatar } from "@/components/ui/initial-gradient-avatar"
import { TransportSchedulePager } from "@/components/transport/transport-schedule-pager"
import { TransportTrackingScheduleToggle } from "@/components/transport/transport-tracking-schedule-toggle"
import type { DriverStudent, TransportScheduleType } from "@/services/driver/types"
import { PRIMARY_COLOR } from "@/lib/theme-colors"

function StudentRow({ student }: { student: DriverStudent }) {
  const classLine = [student.classLabel, student.sectionLabel].filter(Boolean).join(" - ")

  return (
    <View className="flex-row items-center gap-3 border-t border-border py-3 first:border-t-0">
      <InitialGradientAvatar
        photoUrl={student.profilePhotoUrl}
        displayName={student.displayName}
        avatarSeed={student.studentId}
        size={44}
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="text-base font-medium text-foreground" numberOfLines={1}>
          {student.displayName}
        </Text>
        {classLine ? <Text className="text-sm text-muted-foreground">Class · {classLine}</Text> : null}
        {student.stop ? (
          <Text className="text-sm text-muted-foreground">
            Stop {String(student.stop.sequence).padStart(2, "0")} · {student.stop.stopName}
          </Text>
        ) : null}
      </View>
    </View>
  )
}

function StudentListPage({
  students,
  loading,
  scheduleType,
}: {
  students: DriverStudent[]
  loading: boolean
  scheduleType: TransportScheduleType
}) {
  if (loading) {
    return (
      <View className="py-6">
        <ActivityIndicator color={PRIMARY_COLOR} />
      </View>
    )
  }
  if (students.length === 0) {
    return (
      <Text className="py-4 text-center text-sm text-muted-foreground">
        No students assigned for {scheduleType === "morning_pickup" ? "morning pickup" : "afternoon drop"}.
      </Text>
    )
  }
  return (
    <View>
      {students.map((student) => (
        <StudentRow key={student.studentId} student={student} />
      ))}
    </View>
  )
}

export function AssignedStudentsCard({
  scheduleType,
  onScheduleTypeChange,
  studentsBySchedule,
  studentsLoadingBySchedule,
}: {
  scheduleType: TransportScheduleType
  onScheduleTypeChange: (value: TransportScheduleType) => void
  studentsBySchedule: Record<TransportScheduleType, DriverStudent[]>
  studentsLoadingBySchedule: Record<TransportScheduleType, boolean>
}) {
  const scrollX = useSharedValue(0)
  const pageWidth = useSharedValue(0)

  return (
    <View className="rounded-2xl border border-border bg-card p-4">
      <Text className="text-base font-semibold text-foreground">Assigned students</Text>
      <View className="mt-3">
        <TransportTrackingScheduleToggle
          scheduleType={scheduleType}
          onScheduleTypeChange={onScheduleTypeChange}
          scrollX={scrollX}
          pagerPageWidth={pageWidth}
        />
      </View>
      <View className="mt-4 min-h-[120px]">
        <TransportSchedulePager
          scheduleType={scheduleType}
          onPageChange={onScheduleTypeChange}
          scrollX={scrollX}
          pageWidth={pageWidth}
          morningPage={
            <StudentListPage
              students={studentsBySchedule.morning_pickup}
              loading={studentsLoadingBySchedule.morning_pickup}
              scheduleType="morning_pickup"
            />
          }
          afternoonPage={
            <StudentListPage
              students={studentsBySchedule.afternoon_drop}
              loading={studentsLoadingBySchedule.afternoon_drop}
              scheduleType="afternoon_drop"
            />
          }
        />
      </View>
    </View>
  )
}