import { Suspense } from "react"

import { PortalTransportAssignmentView } from "@/features/transport/portal-transport-assignment"

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
      <PortalTransportAssignmentView />
    </Suspense>
  )
}