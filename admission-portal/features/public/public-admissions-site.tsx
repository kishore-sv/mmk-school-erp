import { Suspense } from "react"

import { ApplicantAuthProvider } from "@/features/auth/applicant-auth"
import { PublicAdmissionsSiteRenderer, type PublicSiteWebsite } from "@/features/public/public-admissions-site-renderer"
import { PublicNavActions } from "@/features/public/public-nav-actions"
import { themeStyleProps } from "@/lib/public-site/theme"

import { formatDisplayDate } from "@/lib/format-display-date"
import type { PortalContextResponse, PublishedWebsiteResponse } from "@/lib/admission-types"

export function PublicAdmissionsSite({
  website,
  context,
}: {
  website: PublishedWebsiteResponse
  context: PortalContextResponse
}) {
  if (website.platformFeatures?.publicWebsite === false) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-2 px-4 text-center">
        <p className="text-lg font-semibold">{website.school.name}</p>
        <p className="text-muted-foreground max-w-md text-sm">
          The public school website is not enabled for this school. Please contact the school office for information.
        </p>
        {website.school.email ? <p className="text-sm">{website.school.email}</p> : null}
      </div>
    )
  }

  if (website.settings?.websiteEnabled === false) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-2 px-4 text-center">
        <p className="text-lg font-semibold">{website.school.name}</p>
        <p className="text-muted-foreground max-w-md text-sm">
          The public admissions website is temporarily unavailable. Please contact the school office for admission enquiries.
        </p>
        {website.school.email ? <p className="text-sm">{website.school.email}</p> : null}
      </div>
    )
  }

  const siteWebsite = website.website as PublicSiteWebsite

  return (
    <div className="min-h-svh bg-background text-foreground" style={themeStyleProps(context.portalTheme)}>
      <Suspense fallback={null}>
        <ApplicantAuthProvider theme={context.portalTheme}>
          <PublicAdmissionsSiteRenderer
            school={{
              name: website.school.name,
              logoUrl: website.school.logoUrl,
              email: website.school.email,
              phone: website.school.phone,
              address: website.school.address,
            }}
            website={siteWebsite}
            context={{
              admissionsOpen: context.admissionsOpen,
              academicYearName: context.academicYear?.name ?? null,
              admissionStartDate: context.cycle?.opensOn ?? context.academicYear?.admissionStartDate ?? null,
              admissionEndDate: context.cycle?.closesOn ?? context.academicYear?.admissionEndDate ?? null,
              eligibleClassNames: context.eligibleClasses.map((g) => g.name),
              applicationFeesEnabled: context.applicationFeesEnabled,
              formatDate: formatDisplayDate,
              navActions: <PublicNavActions admissionsOpen={context.admissionsOpen} />,
            }}
          />
        </ApplicantAuthProvider>
      </Suspense>
    </div>
  )
}