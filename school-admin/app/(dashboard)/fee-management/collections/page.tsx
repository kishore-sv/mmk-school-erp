import { Suspense } from "react"

import { ModuleScreen } from "@/components/module-screen"
import { FeeCollectionsShell } from "@/features/fee-management/fee-collections-shell"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/fee-management")
const page = group?.items.find((item) => item.href === "/fee-management/collections")

export default async function FeeCollectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  return (
    <ModuleScreen
      title={page?.title ?? "Collections"}
      description={
        page?.description ??
        "Track student dues, record offline and online payments, and review collection totals for the academic year."
      }
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Fee Management" },
        { label: page?.title ?? "Collections" },
      ]}
    >
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading collections...</p>}>
        <FeeCollectionsShell initialTab={tab} />
      </Suspense>
    </ModuleScreen>
  )
}