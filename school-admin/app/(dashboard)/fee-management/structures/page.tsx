import { Suspense } from "react"

import { ModuleScreen } from "@/components/module-screen"
import { FeeStructuresShell } from "@/features/fee-management/fee-structures-shell"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/fee-management")
const page = group?.items.find((item) => item.href === "/fee-management/structures")

export default async function FeeStructuresPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  return (
    <ModuleScreen
      title={page?.title ?? "Structures"}
      description={
        page?.description ??
        "Define fee heads, build class-wise structures, assign fees to students, and configure online payment providers."
      }
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Fee Management" },
        { label: page?.title ?? "Structures" },
      ]}
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading fee structures...</p>}>
        <FeeStructuresShell initialTab={tab} />
      </Suspense>
    </ModuleScreen>
  )
}