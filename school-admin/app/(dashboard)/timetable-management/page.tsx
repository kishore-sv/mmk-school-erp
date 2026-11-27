import { Suspense } from "react"

import { ModuleScreen } from "@/components/module-screen"
import { TimetableManagementShell } from "@/features/timetable/timetable-management-shell"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/timetable-management")
const main = group?.items.find((item) => item.href === "/timetable-management")

export default async function TimetableManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  return (
    <ModuleScreen
      title={main?.title ?? "Timetable"}
      description={
        main?.description ??
        "Plan weekly schedules by section or teacher. Holidays come from the school calendar."
      }
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Timetable Management" },
        { label: main?.title ?? "Timetable" },
      ]}
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading timetable...</p>}>
        <TimetableManagementShell initialTab={tab} />
      </Suspense>
    </ModuleScreen>
  )
}