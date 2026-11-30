import fs from "node:fs"
import path from "node:path"

const roles = [
  {
    role: "teacher",
    layoutImport: `import { TeacherSidebar } from "@/components/teacher/teacher-sidebar"`,
    sidebar: "<TeacherSidebar />",
    nav: [
      ["", "Dashboard", "Overview for your classes, tasks, and notifications."],
      ["profile", "Profile", "Your staff profile."],
      ["timetable", "My timetable", "Your teaching timetable will appear here."],
      ["classes", "My classes", "Classes and sections assigned to you."],
      ["attendance", "Attendance", "Mark and review attendance from here."],
      ["diary-homework", "Diary & homework", "Digital diary and homework tools."],
      ["marks", "Marks & progress", "Marks entry and student progress."],
      ["calendar", "School calendar", "Holidays and school events."],
      ["communication", "Communication", "Messages and school announcements."],
      ["settings", "Settings", "Account and notification preferences."],
      ["help", "Help", "Guides for the teacher portal."],
    ],
  },
  {
    role: "student",
    layoutImport: `import { StudentSidebar } from "@/components/student/student-sidebar"`,
    sidebar: "<StudentSidebar />",
    nav: [
      ["", "Dashboard", "Your day at a glance."],
      ["profile", "Profile", "Your student profile."],
      ["timetable", "Timetable", "Your class timetable."],
      ["attendance", "Attendance", "Your attendance record."],
      ["diary-homework", "Diary & homework", "Diary entries, homework, and materials."],
      ["exams", "Exams & results", "Examinations and published results."],
      ["calendar", "Calendar", "School calendar and events."],
      ["notifications", "Notifications", "Alerts and messages."],
      ["settings", "Settings", "Account and notification preferences."],
      ["help", "Help", "Guides for the student portal."],
    ],
  },
  {
    role: "parent",
    layoutImport: `import { ParentSidebar } from "@/components/parent/parent-sidebar"`,
    sidebar: "<ParentSidebar />",
    nav: [
      ["", "Dashboard", "Updates for your selected child."],
      ["profile", "Child profile", "Profile for the child you are viewing."],
      ["timetable", "Timetable", "Timetable for the selected child."],
      ["attendance", "Attendance", "Attendance for the selected child."],
      ["diary-homework", "Diary & homework", "Diary and homework for the selected child."],
      ["exams", "Exams & results", "Examination results for the selected child."],
      ["fees", "Fees", "Fee balances and payments."],
      ["leave", "Leave", "Leave applications."],
      ["calendar", "Calendar", "School calendar."],
      ["communication", "Communication", "Messages with the school."],
      ["notifications", "Notifications", "Alerts for your account."],
      ["settings", "Settings", "Account and notification preferences."],
      ["help", "Help", "Guides for the parent portal."],
    ],
  },
]

function pageContent(title, description) {
  return `import { PortalPageIntro } from "@/components/portal-page-intro"

export default function Page() {
  return (
    <PortalPageIntro
      title=${JSON.stringify(title)}
      description=${JSON.stringify(description + " This page is a placeholder until the feature ships.")}
    />
  )
}
`
}

const root = path.resolve(import.meta.dirname, "..")

for (const config of roles) {
  const layoutDir = path.join(root, "app", config.role, "(app)")
  fs.mkdirSync(layoutDir, { recursive: true })
  const layout = `import { PortalRoleLayout } from "@/components/portal-role-layout"
${config.layoutImport}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalRoleLayout sidebar={${config.sidebar}}>{children}</PortalRoleLayout>
}
`
  fs.writeFileSync(path.join(layoutDir, "layout.tsx"), layout)
  for (const [segment, title, description] of config.nav) {
    const dir = segment ? path.join(layoutDir, segment) : layoutDir
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, "page.tsx"), pageContent(title, description))
  }
}