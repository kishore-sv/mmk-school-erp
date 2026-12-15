import type { PublicSitePublishedWebsite } from "@/lib/public-site"

import { PageSection, ProseBlock } from "@/features/public-site/pages/page-section"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function AboutPage({ website }: { website: PublicSitePublishedWebsite }) {
  const about = website.about
  return (
    <PageSection title="About Us">
      {about.overview ? <ProseBlock>{about.overview}</ProseBlock> : null}
      {about.establishmentYear ? (
        <p className="text-muted-foreground text-sm">Established {about.establishmentYear}</p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {about.vision ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Vision</CardTitle>
            </CardHeader>
            <CardContent>
              <ProseBlock>{about.vision}</ProseBlock>
            </CardContent>
          </Card>
        ) : null}
        {about.mission ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Mission</CardTitle>
            </CardHeader>
            <CardContent>
              <ProseBlock>{about.mission}</ProseBlock>
            </CardContent>
          </Card>
        ) : null}
      </div>
      {about.philosophy ? (
        <div>
          <h2 className="text-xl font-semibold">Educational philosophy</h2>
          <ProseBlock>{about.philosophy}</ProseBlock>
        </div>
      ) : null}
      {website.home.principal.enabled && website.home.principal.message ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{website.home.principal.name || "Principal"}&apos;s message</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-xs">{website.home.principal.designation}</p>
            <ProseBlock>{website.home.principal.message}</ProseBlock>
          </CardContent>
        </Card>
      ) : null}
      {about.chairman.enabled && about.chairman.message ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{about.chairman.name || "Management"}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-xs">{about.chairman.designation}</p>
            <ProseBlock>{about.chairman.message}</ProseBlock>
          </CardContent>
        </Card>
      ) : null}
    </PageSection>
  )
}
