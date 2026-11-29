import Link from "next/link"

import { PortalProfilePreview } from "@/components/marketing/portal-profile-preview"
import { CtaBand, PageContainer, PageHero } from "@/components/marketing/page-shell"
import { createMetadata } from "@/lib/seo/create-metadata"

export const metadata = createMetadata({
  title: "Student portal profile",
  description: "Students see their class placement, roll number, and identifiers in the student portal profile.",
  path: "/platform/student-portal/profile",
})

export default function Page() {
  return (
    <>
      <PageHero
        title="Student portal profile"
        description="The profile page summarizes enrollment for the signed-in student. Sensitive administrative notes stay in school admin."
      />
      <PageContainer className="grid gap-8 py-12 lg:grid-cols-2">
        <div className="space-y-4 text-sm text-muted-foreground">
          <p>
            Students open <strong className="text-foreground">Profile</strong> from the sidebar to confirm class, section,
            roll number, and portal username. Photo and demographic fields come from the same student record the office
            maintains.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Dashboard and timetable use the active academic year.</li>
            <li>Calendar shows published holidays and events for everyone at the school.</li>
            <li>Profile fields are read-only in the portal.</li>
          </ul>
          <Link className="text-foreground underline underline-offset-4" href="/platform/student-portal">
            Back to student portal overview
          </Link>
        </div>
        <PortalProfilePreview role="student" />
      </PageContainer>
      <CtaBand title="See a student profile in your school" description="We can sign in on the tenant portal during a guided demo." />
    </>
  )
}