import type { PublicSitePublishedWebsite, PublicSiteSchool } from "@/lib/public-site"

import { PublicContactEnquiryForm } from "@/features/public/public-contact-enquiry-form"
import { PageSection } from "@/features/public-site/pages/page-section"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function ContactPage({ school, website }: { school: PublicSiteSchool; website: PublicSitePublishedWebsite }) {
  const contact = website.contact
  return (
    <PageSection title="Contact Us">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{school.name}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground space-y-2 text-sm">
            {school.address ? <p>{school.address}</p> : null}
            {school.phone ? <p>{school.phone}</p> : null}
            {school.email ? <p>{school.email}</p> : null}
            {contact.additionalPhones.map((phone) => (
              <p key={phone}>{phone}</p>
            ))}
            {contact.officeHours ? <p>Office hours: {contact.officeHours}</p> : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Send an enquiry</CardTitle>
          </CardHeader>
          <CardContent>
            <PublicContactEnquiryForm />
          </CardContent>
        </Card>
      </div>
      {contact.mapsUrl?.trim() ? (
        <div className="overflow-hidden rounded-xl border">
          <iframe
            title="School location map"
            src={contact.mapsUrl}
            className="min-h-80 w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      ) : null}
    </PageSection>
  )
}