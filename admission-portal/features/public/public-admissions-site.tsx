import Link from "next/link"
import { IconArrowRight } from "@tabler/icons-react"
import { PublicAdmissionsSiteRenderer, type PublicSiteWebsite } from "@/features/public/public-admissions-site-renderer"

import { buttonVariants } from "@/components/ui/button"
import { formatDisplayDate } from "@/lib/format-display-date"
import type { PortalContextResponse, PublishedWebsiteResponse } from "@/lib/admission-types"

export function PublicAdmissionsSite({
  website,
  context,
}: {
  website: PublishedWebsiteResponse
  context: PortalContextResponse
}) {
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
  )
}

function PublicNavActions({ admissionsOpen }: { admissionsOpen: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Link className={buttonVariants({ variant: "outline" })} href="/login">
        Sign in
      </Link>
      {admissionsOpen ? (
        <Link className={buttonVariants()} href="/signup">
          Start application
          <IconArrowRight className="size-4" />
        </Link>
      ) : null}
    </div>
  )
}