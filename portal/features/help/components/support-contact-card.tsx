import { IconMail, IconPhone } from "@tabler/icons-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { PortalSupportContact } from "@/lib/help/api"

export function SupportContactCard({ contact }: { contact: PortalSupportContact }) {
  const hasEmail = Boolean(contact.email)
  const hasPhone = Boolean(contact.phone)
  const hasAny = hasEmail || hasPhone

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Contact your school</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {contact.message ? <p className="text-muted-foreground">{contact.message}</p> : null}
        {hasEmail ? (
          <a href={`mailto:${contact.email}`} className="flex items-center gap-2 hover:underline">
            <IconMail className="size-4 shrink-0" />
            {contact.email}
          </a>
        ) : null}
        {hasPhone ? (
          <a href={`tel:${contact.phone!.replace(/\s/g, "")}`} className="flex items-center gap-2 hover:underline">
            <IconPhone className="size-4 shrink-0" />
            {contact.phone}
          </a>
        ) : null}
        {contact.availability ? <p className="text-muted-foreground">{contact.availability}</p> : null}
        {!hasAny ? (
          <p className="text-muted-foreground">Please contact your school administration for assistance.</p>
        ) : null}
      </CardContent>
    </Card>
  )
}