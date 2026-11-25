import { notFound } from "next/navigation"

import { ModuleScreen } from "@/components/module-screen"
import { SchoolDashboard } from "@/features/dashboard/school-dashboard"
import { SchoolSetupSectionHub } from "@/features/school-setup/section-hub"
import { navigation } from "@/lib/navigation"

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params
  const section = navigation.find((item) => item.href === `/${module}`)
  if (!section) {
    notFound()
  }
  const crumbs =
    section.href === "/dashboard"
      ? [{ label: "Dashboard" }]
      : [
          { label: "Dashboard", href: "/dashboard" },
          { label: section.title },
        ]

  return (
    <ModuleScreen title={section.title} description={section.description} crumbs={crumbs}>
      {section.href === "/dashboard" ? <SchoolDashboard /> : null}
      {section.href === "/school-setup" || section.href === "/academic-management" ? (
        <SchoolSetupSectionHub items={section.items} />
      ) : null}
    </ModuleScreen>
  )
}
