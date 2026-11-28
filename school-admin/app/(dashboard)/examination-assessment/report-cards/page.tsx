import { Suspense } from "react"

import { ModuleScreen } from "@/components/module-screen"
import { ReportCardsShell } from "@/features/examination/report-cards-shell"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/examination-assessment")
const page = group?.items.find((item) => item.href === "/examination-assessment/report-cards")

export default async function ReportCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  return (
    <ModuleScreen
      title={page?.title ?? "Report cards"}
      description={page?.description ?? "Preview student report cards and class result summaries from published examinations."}
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Examinations" },
        { label: page?.title ?? "Report cards" },
      ]}
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading report cards...</p>}>
        <ReportCardsShell initialTab={tab} />
      </Suspense>
    </ModuleScreen>
  )
}