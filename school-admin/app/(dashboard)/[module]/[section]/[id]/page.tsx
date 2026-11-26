import { notFound } from "next/navigation"

import { ModuleScreen } from "@/components/module-screen"
import { StudentProfile } from "@/features/student-management/student-profile"
import { navigation } from "@/lib/navigation"

export default async function SectionDetailPage({
  params,
}: {
  params: Promise<{ module: string; section: string; id: string }>
}) {
  const { module, section, id } = await params
  if (module !== "student-management" || section !== "directory") {
    notFound()
  }
  const group = navigation.find((item) => item.href === `/${module}`)
  const item = group?.items.find((entry) => entry.href === `/${module}/${section}`)
  if (!group || !item) {
    notFound()
  }
  return (
    <ModuleScreen
      title="Student profile"
      description="Placement, parents/guardians, address, and portal access for one student."
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group.title, href: group.href },
        { label: item.title, href: item.href },
        { label: "Profile" },
      ]}
    >
      <StudentProfile studentId={id} />
    </ModuleScreen>
  )
}