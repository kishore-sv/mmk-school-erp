import { ApplicationForm } from "@/features/applications/application-form"
import type { PortalContextResponse } from "@/lib/admission-types"
import { serverSchoolApi } from "@/lib/server-api"

export default async function NewApplicationPage() {
  const context = await serverSchoolApi<PortalContextResponse>("/admissions/public/context")
  return <ApplicationForm context={context} />
}