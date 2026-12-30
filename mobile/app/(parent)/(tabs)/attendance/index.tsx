import { FeatureTabGate } from "../../../../components/navigation/feature-tab-gate"
import { StudentAttendanceScreen } from "../../../../components/attendance/student-attendance-screen"

export default function ParentAttendanceTab() {
  return (
    <FeatureTabGate role="parent" href="/(parent)/(tabs)/attendance" title="Attendance">
      <StudentAttendanceScreen title="Attendance" role="parent" subtitle="Attendance for the selected child." />
    </FeatureTabGate>
  )
}
