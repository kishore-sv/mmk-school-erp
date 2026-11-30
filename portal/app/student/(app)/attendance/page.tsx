import { PortalStudentAttendanceView } from "@/features/attendance/portal-student-attendance-view"

export default function Page() {
  return (
    <PortalStudentAttendanceView
      role="student"
      title="Attendance"
      description="Your submitted attendance for the active academic year."
    />
  )
}