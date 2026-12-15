import { isStandardPublishedWebsite, type PublicSiteAdmissionContext, type PublicSiteSchool } from "@/lib/public-site"

import type { PortalContextResponse, PublishedWebsiteResponse } from "@/lib/admission-types"

export function mapPublicSiteSchool(website: PublishedWebsiteResponse): PublicSiteSchool {
  return {
    name: website.school.name,
    logoUrl: website.school.logoUrl,
    bannerUrl: website.school.bannerUrl,
    email: website.school.email,
    phone: website.school.phone,
    address: website.school.address,
    description: website.school.description,
    website: website.school.website,
  }
}

export function mapAdmissionContext(context: PortalContextResponse): PublicSiteAdmissionContext {
  return {
    admissionsOpen: context.admissionsOpen,
    academicYearName: context.academicYear?.name ?? null,
    eligibleClassNames: context.eligibleClasses.map((grade) => grade.name),
    applicationFeesEnabled: context.applicationFeesEnabled,
  }
}

export function standardWebsiteFromResponse(website: PublishedWebsiteResponse) {
  if (!isStandardPublishedWebsite(website.website)) {
    return null
  }
  return website.website
}