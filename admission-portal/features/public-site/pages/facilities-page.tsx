import type { PublicSitePublishedWebsite } from "@/lib/public-site"

import { PageSection } from "@/features/public-site/pages/page-section"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function FacilitiesPage({ website }: { website: PublicSitePublishedWebsite }) {
  return (
    <PageSection title="Facilities">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {website.facilities.map((facility) => (
          <Card key={facility.id}>
            {facility.imageUrl ? (
              <div className="overflow-hidden rounded-t-xl border-b">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={facility.imageUrl} alt="" className="aspect-video w-full object-cover" loading="lazy" decoding="async" />
              </div>
            ) : null}
            <CardHeader>
              <CardTitle className="text-base">{facility.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm leading-relaxed">{facility.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      {website.facilities.length === 0 ? (
        <p className="text-muted-foreground text-sm">Facility information will appear here once published by the school.</p>
      ) : null}
    </PageSection>
  )
}
