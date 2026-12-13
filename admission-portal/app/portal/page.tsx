import { ParentDashboard } from "@/features/dashboard/parent-dashboard"
import type { PortalContextResponse } from "@/lib/admission-types"
import { serverSchoolApi } from "@/lib/server-api"

export default async function PortalDashboardPage() {
  const context = await serverSchoolApi<PortalContextResponse>("/admissions/public/context")
  return <ParentDashboard context={context} />
}