import { Suspense } from "react"

import { ModuleScreen } from "@/components/module-screen"
import { ExaminationsShell } from "@/features/examination/examinations-shell"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/examination-assessment")
const page = group?.items.find((item) => item.href === "/examination-assessment/examinations")

export default async function ExaminationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  return (
    <ModuleScreen
      title={page?.title ?? "Examinations"}
      description={
        page?.description ??
        "Configure exam patterns, schedule examinations, monitor marks entry, and publish results."
      }
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Examinations" },
        { label: page?.title ?? "Examinations" },
      ]}
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading examinations...</p>}>
        <ExaminationsShell initialTab={tab} />
      </Suspense>
    </ModuleScreen>
  )
}