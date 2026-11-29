import Link from "next/link"

import { PortalProfilePreview } from "@/components/marketing/portal-profile-preview"
import { CtaBand, PageContainer, PageHero } from "@/components/marketing/page-shell"
import { createMetadata } from "@/lib/seo/create-metadata"

export const metadata = createMetadata({
  title: "Parent portal child profile",
  description: "Parents review the selected child's class placement and identifiers while staying signed in to their own account.",
  path: "/platform/parent-portal/profile",
})

export default function Page() {
  return (
    <>
      <PageHero
        title="Parent portal child profile"
        description="The child profile page follows the sidebar child switcher. Parents never sign in as the student."
      />
      <PageContainer className="grid gap-8 py-12 lg:grid-cols-2">
        <div className="space-y-4 text-sm text-muted-foreground">
          <p>
            Parents open <strong className="text-foreground">Child profile</strong> to confirm which learner they are
            viewing, then continue to timetable, attendance, or fees for that child.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Switching children updates profile, timetable, and dashboard context together.</li>
            <li>Calendar and school-wide events stay the same across children.</li>
            <li>Only linked students appear in the switcher.</li>
          </ul>
          <Link className="text-foreground underline underline-offset-4" href="/platform/parent-portal">
            Back to parent portal overview
          </Link>
        </div>
        <PortalProfilePreview role="parent" />
      </PageContainer>
      <CtaBand title="See multi-child switching" description="We will show profile and timetable for two linked students in one parent session." />
    </>
  )
}