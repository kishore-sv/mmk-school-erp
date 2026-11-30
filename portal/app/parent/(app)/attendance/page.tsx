import { PortalStudentAttendanceView } from "@/features/attendance/portal-student-attendance-view"

export default function Page() {
  return (
    <PortalStudentAttendanceView
      role="parent"
      title="Attendance"
      description="Monthly attendance for the child you are viewing."
    />
  )
}