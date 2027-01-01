import type { ReactNode } from "react"
import {
  IconBell,
  IconBook,
  IconCalendar,
  IconCash,
  IconChalkboard,
  IconClipboardCheck,
  IconHeadset,
  IconHome,
  IconLayoutDashboard,
  IconMessage,
  IconBus,
  IconNavigation,
  IconSchool,
  IconSettings,
  IconSpeakerphone,
  IconUser,
} from "@tabler/icons-react"

export type PortalNavItem = {
  title: string
  url: string
  icon: ReactNode
  items?: { title: string; url: string }[]
}

export const teacherNavigation: PortalNavItem[] = [
  { title: "Dashboard", url: "/teacher", icon: <IconLayoutDashboard /> },
  { title: "Profile", url: "/teacher/profile", icon: <IconUser /> },
  { title: "My timetable", url: "/teacher/timetable", icon: <IconCalendar /> },
  { title: "My classes", url: "/teacher/classes", icon: <IconSchool /> },
  { title: "Attendance", url: "/teacher/attendance", icon: <IconClipboardCheck /> },
  { title: "Homework", url: "/teacher/homework", icon: <IconBook /> },
  { title: "Marks & progress", url: "/teacher/marks", icon: <IconChalkboard /> },
  { title: "School calendar", url: "/teacher/calendar", icon: <IconCalendar /> },
  { title: "Transport routes", url: "/teacher/transport/routes", icon: <IconBus /> },
  { title: "Communication", url: "/teacher/communication", icon: <IconMessage /> },
  { title: "Announcements", url: "/teacher/announcements", icon: <IconSpeakerphone /> },
  { title: "Notifications", url: "/teacher/notifications", icon: <IconBell /> },
  { title: "Settings", url: "/teacher/settings", icon: <IconSettings /> },
  { title: "Help", url: "/teacher/help", icon: <IconHeadset /> },
]

export const studentNavigation: PortalNavItem[] = [
  { title: "Dashboard", url: "/student", icon: <IconHome /> },
  { title: "Profile", url: "/student/profile", icon: <IconUser /> },
  { title: "Timetable", url: "/student/timetable", icon: <IconCalendar /> },
  { title: "Attendance", url: "/student/attendance", icon: <IconClipboardCheck /> },
  { title: "Diary & homework", url: "/student/diary-homework", icon: <IconBook /> },
  { title: "Fees", url: "/student/fees", icon: <IconCash /> },
  { title: "Exams & results", url: "/student/exams", icon: <IconChalkboard /> },
  { title: "Calendar", url: "/student/calendar", icon: <IconCalendar /> },
  { title: "My transport", url: "/student/transport/routes", icon: <IconBus /> },
  { title: "Bus tracking", url: "/student/transport/tracking", icon: <IconNavigation /> },
  { title: "Announcements", url: "/student/announcements", icon: <IconSpeakerphone /> },
  { title: "Notifications", url: "/student/notifications", icon: <IconMessage /> },
  { title: "Settings", url: "/student/settings", icon: <IconSettings /> },
  { title: "Help", url: "/student/help", icon: <IconHeadset /> },
]

export const parentNavigation: PortalNavItem[] = [
  { title: "Dashboard", url: "/parent", icon: <IconHome /> },
  { title: "Child profile", url: "/parent/profile", icon: <IconUser /> },
  { title: "Timetable", url: "/parent/timetable", icon: <IconCalendar /> },
  { title: "Attendance", url: "/parent/attendance", icon: <IconClipboardCheck /> },
  { title: "Diary & homework", url: "/parent/diary-homework", icon: <IconBook /> },
  { title: "Exams & results", url: "/parent/exams", icon: <IconChalkboard /> },
  { title: "Fees", url: "/parent/fees", icon: <IconCash /> },
  { title: "Calendar", url: "/parent/calendar", icon: <IconCalendar /> },
  { title: "Child transport", url: "/parent/transport/routes", icon: <IconBus /> },
  { title: "Bus tracking", url: "/parent/transport/tracking", icon: <IconNavigation /> },
  { title: "Communication", url: "/parent/communication", icon: <IconMessage /> },
  { title: "Announcements", url: "/parent/announcements", icon: <IconSpeakerphone /> },
  { title: "Notifications", url: "/parent/notifications", icon: <IconBell /> },
  { title: "Settings", url: "/parent/settings", icon: <IconSettings /> },
  { title: "Help", url: "/parent/help", icon: <IconHeadset /> },
]

export function homeForRole(role: "teacher" | "student" | "parent"): string {
  return `/${role}`
}

export function loginForRole(role: "teacher" | "student" | "parent"): string {
  return `/${role}/login`
}