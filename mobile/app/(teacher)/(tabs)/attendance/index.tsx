import { FeatureTabGate } from "../../../../components/navigation/feature-tab-gate"
import { TeacherAttendanceScreen } from "../../../../components/attendance/teacher-attendance-screen"

export default function TeacherAttendanceTab() {
  return (
    <FeatureTabGate role="teacher" href="/(teacher)/(tabs)/attendance" title="Attendance">
      <TeacherAttendanceScreen />
    </FeatureTabGate>
  )
}
