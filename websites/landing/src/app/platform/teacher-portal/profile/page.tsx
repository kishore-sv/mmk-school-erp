import Link from "next/link"

import { PortalProfilePreview } from "@/components/marketing/portal-profile-preview"
import { CtaBand, PageContainer, PageHero } from "@/components/marketing/page-shell"
import { createMetadata } from "@/lib/seo/create-metadata"

export const metadata = createMetadata({
  title: "Teacher portal profile",
  description: "Teachers review their staff profile, department, and work contact details in the teacher portal.",
  path: "/platform/teacher-portal/profile",
})

export default function Page() {
  return (
    <>
      <PageHero
        title="Teacher portal profile"
        description="Teachers use the profile page to confirm designation, department, and work contact information linked to their portal sign-in."
      />
      <PageContainer className="grid gap-8 py-12 lg:grid-cols-2">
        <div className="space-y-4 text-sm text-muted-foreground">
          <p>
            The teacher portal now includes a dedicated <strong className="text-foreground">Profile</strong> item in the
            sidebar alongside dashboard, timetable, classes, and the shared school calendar.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Staff photos and qualification fields sync from teacher management.</li>
            <li>Work email matches the teacher sign-in identity.</li>
            <li>HR-only internal notes are not shown in the portal.</li>
          </ul>
          <Link className="text-foreground underline underline-offset-4" href="/platform/teacher-portal">
            Back to teacher portal overview
          </Link>
        </div>
        <PortalProfilePreview role="teacher" />
      </PageContainer>
      <CtaBand title="Walk through the teacher portal" description="We will open timetable, calendar, and profile on your subdomain." />
    </>
  )
}