import { FeatureTabGate } from "../../../../components/navigation/feature-tab-gate"
import { StudentAttendanceScreen } from "../../../../components/attendance/student-attendance-screen"

export default function StudentAttendanceTab() {
  return (
    <FeatureTabGate role="student" href="/(student)/(tabs)/attendance" title="Attendance">
      <StudentAttendanceScreen
        title="Attendance"
        role="student"
        subtitle="Your attendance history for the selected month."
      />
    </FeatureTabGate>
  )
}
