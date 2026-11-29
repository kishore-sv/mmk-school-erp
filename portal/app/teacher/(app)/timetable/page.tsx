import { PortalTimetableView } from "@/features/timetable/portal-timetable-view"

export default function Page() {
  return (
    <PortalTimetableView
      role="teacher"
      title="My timetable"
      description="Your teaching periods for the selected week."
    />
  )
}