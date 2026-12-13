import { notFound } from "next/navigation"

import { ModuleScreen } from "@/components/module-screen"
import { ParentProfile } from "@/features/parent-management/parent-profile"
import { TeacherProfile } from "@/features/teacher-management/teacher-profile"
import { ApplicationProfile } from "@/features/admission-management/application-profile"
import { StudentProfile } from "@/features/student-management/student-profile"
import { navigation } from "@/lib/navigation"

const profileRoutes = new Set([
  "student-management/directory",
  "teacher-management/directory",
  "parent-management/directory",
  "admission-management/applications",
])

export default async function SectionDetailPage({
  params,
}: {
  params: Promise<{ module: string; section: string; id: string }>
}) {
  const { module, section, id } = await params
  const routeKey = `${module}/${section}`
  if (!profileRoutes.has(routeKey)) {
    notFound()
  }
  const group = navigation.find((item) => item.href === `/${module}`)
  const item = group?.items.find((entry) => entry.href === `/${module}/${section}`)
  if (!group || !item) {
    notFound()
  }

  const title =
    module === "admission-management"
      ? "Application details"
      : module === "teacher-management"
        ? "Teacher profile"
        : module === "parent-management"
          ? "Parent profile"
          : "Student profile"

  const description =
    module === "teacher-management"
      ? "Employment, assignments, qualifications, and portal access for one teacher."
      : module === "parent-management"
        ? "Linked students, contact details, and portal access for one parent or guardian."
        : "Placement, parents/guardians, address, and portal access for one student."

  return (
    <ModuleScreen
      title={title}
      description={description}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group.title, href: group.href },
        { label: item.title, href: item.href },
        { label: "Profile" },
      ]}
    >
      {module === "admission-management" ? <ApplicationProfile applicationId={id} /> : null}
      {module === "student-management" ? <StudentProfile studentId={id} /> : null}
      {module === "teacher-management" ? <TeacherProfile teacherId={id} /> : null}
      {module === "parent-management" ? <ParentProfile parentId={id} /> : null}
    </ModuleScreen>
  )
}