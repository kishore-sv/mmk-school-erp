import { StudentAttendanceScreen } from "../../../../components/attendance/student-attendance-screen"

export default function StudentAttendanceTab() {
  return (
    <StudentAttendanceScreen
      title="Attendance"
      role="student"
      subtitle="Your attendance history for the selected month."
    />
  )
}