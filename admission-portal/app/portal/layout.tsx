import type { ReactNode } from "react"

import { ParentPortalShell } from "@/components/parent-portal-shell"
import type { PortalContextResponse } from "@/lib/admission-types"
import { serverSchoolApi } from "@/lib/server-api"

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const context = await serverSchoolApi<PortalContextResponse>("/admissions/public/context")
  return (
    <ParentPortalShell
      schoolName={context.school.name}
      logoUrl={context.school.logoUrl}
      feesEnabled={context.applicationFeesEnabled}
      portalTheme={context.portalTheme}
    >
      {children}
    </ParentPortalShell>
  )
}