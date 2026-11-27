import { ModuleScreen } from "@/components/module-screen"
import { RoomsManager } from "@/features/timetable/rooms-manager"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/timetable-management")
const rooms = group?.items.find((item) => item.href === "/timetable-management/rooms")

export default function TimetableRoomsPage() {
  return (
    <ModuleScreen
      title={rooms?.title ?? "Rooms"}
      description={rooms?.description ?? "Manage classrooms for timetable scheduling."}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Timetable Management" },
        { label: rooms?.title ?? "Rooms" },
      ]}
    >
      <RoomsManager />
    </ModuleScreen>
  )
}