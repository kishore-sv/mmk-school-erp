import { cache } from "react"

import type { PortalContextResponse, PublishedWebsiteResponse } from "@/lib/admission-types"
import { serverSchoolApi } from "@/lib/server-api"

export const getPublishedAdmissionWebsite = cache(async () => {
  return serverSchoolApi<PublishedWebsiteResponse>("/admissions/public/website")
})

export const getAdmissionPortalContext = cache(async () => {
  return serverSchoolApi<PortalContextResponse>("/admissions/public/context")
})