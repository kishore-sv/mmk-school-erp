import { Suspense } from "react"

import { PortalExamsHub } from "@/features/exams/portal-exams-hub"

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
      <PortalExamsHub
        role="student"
        title="Exams & results"
        description="Published examination results for the current academic year."
      />
    </Suspense>
  )
}