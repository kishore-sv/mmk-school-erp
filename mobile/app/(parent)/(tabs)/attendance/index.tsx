import { StudentAttendanceScreen } from "../../../../components/attendance/student-attendance-screen"

export default function ParentAttendanceTab() {
  return (
    <StudentAttendanceScreen title="Attendance" role="parent" subtitle="Attendance for the selected child." />
  )
}