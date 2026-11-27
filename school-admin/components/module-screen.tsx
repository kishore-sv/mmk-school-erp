import { PageHeader } from "@/components/page-header"
import type { Crumb } from "@/lib/page-titles"

export function ModuleScreen({
  title,
  description,
  crumbs,
  children,
}: {
  title: string
  description: string
  crumbs: Crumb[]
  children?: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title={title} description={description} crumbs={crumbs} />
      {children ?? (
        <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          This section is part of the School Admin shell. The working records for it will be added in a later milestone.
        </div>
      )}
    </div>
  )
}
