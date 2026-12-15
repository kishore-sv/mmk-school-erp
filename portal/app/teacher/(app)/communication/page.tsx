import { Suspense } from "react"

import { PortalParentTeacherChat } from "@/components/communication/portal-parent-teacher-chat"

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted-foreground text-sm p-4">Loading conversations…</p>}>
      <div className="flex min-h-0 flex-1 flex-col">
        <PortalParentTeacherChat role="teacher" />
      </div>
    </Suspense>
  )
}