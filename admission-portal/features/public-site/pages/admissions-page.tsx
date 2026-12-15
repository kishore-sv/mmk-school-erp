import Link from "next/link"
import type { PublicSiteAdmissionContext, PublicSitePublishedWebsite } from "@/lib/public-site"

import { PageSection, ProseBlock } from "@/features/public-site/pages/page-section"
import { StatusBadge } from "@/components/status-badge"
import { ApplyOnlineButton } from "@/features/auth/apply-online-button"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function AdmissionsPage({
  website,
  context,
}: {
  website: PublicSitePublishedWebsite
  context: PublicSiteAdmissionContext
}) {
  const content = website.admissions

  return (
    <PageSection title="Admissions">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge value={context.admissionsOpen ? "active" : "applications closed"} />
        {context.academicYearName ? <span className="text-muted-foreground text-sm">Academic year {context.academicYearName}</span> : null}
      </div>

      {context.eligibleClassNames && context.eligibleClassNames.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Classes accepting applications</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-sm">{context.eligibleClassNames.join(", ")}</CardContent>
        </Card>
      ) : null}

      {content.eligibility ? textBlock("Eligibility", content.eligibility) : null}
      {content.procedure ? textBlock("Admission procedure", content.procedure) : null}
      {content.importantDatesNote ? textBlock("Important dates", content.importantDatesNote) : null}
      {content.requiredDocuments ? textBlock("Required documents", content.requiredDocuments) : null}
      {content.feeNote || context.applicationFeesEnabled ? (
        textBlock(
          "Application fee",
          content.feeNote || (context.applicationFeesEnabled ? "Application fees apply for this admission cycle." : "No application fee is configured."),
        )
      ) : null}

      {content.faq.length > 0 ? (
        <div>
          <h2 className="text-xl font-semibold">Frequently asked questions</h2>
          <div className="mt-3 space-y-3">
            {content.faq.map((item) => (
              <Card key={item.id}>
                <CardHeader>
                  <CardTitle className="text-base">{item.question}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ProseBlock>{item.answer}</ProseBlock>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border p-6">
        <p className="font-medium">Ready to begin?</p>
        <p className="text-muted-foreground mt-1 text-sm">
          {context.admissionsOpen
            ? "Create your parent account to save a draft application and submit documents online."
            : "Applications are not open right now. Please check back or contact the school office."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {context.admissionsOpen ? (
            <ApplyOnlineButton label={website.home.hero.primaryCtaLabel} />
          ) : null}
          <Link className={buttonVariants({ variant: "outline" })} href="/contact">
            Contact school
          </Link>
        </div>
      </div>
    </PageSection>
  )
}

function textBlock(title: string, body: string) {
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      <ProseBlock>{body}</ProseBlock>
    </div>
  )
}