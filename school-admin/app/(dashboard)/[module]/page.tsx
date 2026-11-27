import { notFound, redirect } from "next/navigation"

import { ModuleScreen } from "@/components/module-screen"
import { SchoolDashboard } from "@/features/dashboard/school-dashboard"
import { navigation } from "@/lib/navigation"

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params
  const section = navigation.find((item) => item.href === `/${module}`)
  if (!section) {
    notFound()
  }

  if (section.href === "/timetable-management") {
    redirect("/timetable-management")
  }

  if (section.href === "/dashboard") {
    return (
      <ModuleScreen
        title={section.title}
        description={section.description}
        crumbs={[{ label: "Dashboard" }]}
      >
        <SchoolDashboard />
      </ModuleScreen>
    )
  }

  if (section.items.length > 0) {
    redirect(section.items[0].href)
  }

  notFound()
}