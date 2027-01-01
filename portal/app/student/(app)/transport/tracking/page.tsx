import { Suspense } from "react"

import { PortalTransportTrackingView } from "@/features/transport/portal-transport-tracking"

export default function StudentTransportTrackingPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
      <PortalTransportTrackingView />
    </Suspense>
  )
}