import { Suspense } from "react"

import { ModuleScreen } from "@/components/module-screen"
import { TimetableHallTicketsShell } from "@/features/examination/timetable-hall-tickets-shell"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/examination-assessment")
const page = group?.items.find((item) => item.href === "/examination-assessment/timetable-hall-tickets")

export default async function TimetableHallTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  return (
    <ModuleScreen
      title={page?.title ?? "Exam Timetable & Hall Tickets"}
      description={
        page?.description ??
        "Build and publish class exam timetables, generate hall ticket PDFs, and manage PDF display settings."
      }
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Examinations" },
        { label: page?.title ?? "Exam Timetable & Hall Tickets" },
      ]}
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
        <TimetableHallTicketsShell initialTab={tab} />
      </Suspense>
    </ModuleScreen>
  )
}