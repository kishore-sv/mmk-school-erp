import type { ReactNode } from "react"

import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export type PublicSiteTheme = {
  primary: string
  secondary?: string
  background?: string
  foreground?: string
  muted: string
  mutedForeground?: string
  accent: string
  border?: string
  card?: string
  destructive?: string
}

export type PublicSiteSection = {
  id: string
  type: string
  enabled: boolean
  variant?: string
} & Record<string, unknown>

export type LegacyPublicSiteWebsite = {
  templateId: string
  theme: PublicSiteTheme
  sections: PublicSiteSection[]
}

export type StandardPublicSiteWebsiteDraft = {
  schemaVersion?: number
  templateId: "standard"
  theme: PublicSiteTheme
  branding?: { tagline?: string }
  banner?: {
    enabled?: boolean
    text?: string
    textAlign?: "left" | "center" | "right"
  }
  home?: {
    hero?: {
      enabled?: boolean
      headline?: string
      description?: string
      primaryCtaLabel?: string
    }
    introduction?: { enabled?: boolean; title?: string; body?: string }
  }
}

export type PublicSiteWebsite = LegacyPublicSiteWebsite | StandardPublicSiteWebsiteDraft

function isLegacyPublicSiteWebsite(website: PublicSiteWebsite): website is LegacyPublicSiteWebsite {
  return "sections" in website && Array.isArray(website.sections)
}

export type PublicSiteSchool = {
  name: string
  logoUrl?: string | null
  email?: string
  phone?: string
  address?: string
}

export type PublicSiteAdmissionContext = {
  admissionsOpen: boolean
  academicYearName?: string | null
  admissionStartDate?: string | null
  admissionEndDate?: string | null
  eligibleClassNames?: string[]
  applicationFeesEnabled?: boolean
  formatDate: (value: string | null | undefined) => string
  navActions?: ReactNode
}

type RendererProps = {
  school: PublicSiteSchool
  website: PublicSiteWebsite
  context: PublicSiteAdmissionContext
}

export function PublicAdmissionsSiteRenderer({ school, website, context }: RendererProps) {
  const cssVars = {
    "--primary": website.theme.primary,
    "--accent": website.theme.accent,
    "--muted": website.theme.muted,
    ...(website.theme.background ? { "--background": website.theme.background } : {}),
    ...(website.theme.foreground ? { "--foreground": website.theme.foreground } : {}),
  } as React.CSSProperties

  if (!isLegacyPublicSiteWebsite(website)) {
    const hero = website.home?.hero
    const intro = website.home?.introduction
    const headline =
      hero?.enabled !== false && hero?.headline ? hero.headline : `Admissions at ${school.name}`
    const subheadline =
      hero?.enabled !== false && hero?.description
        ? hero.description
        : website.branding?.tagline ?? "Review admission details and submit an application for your child online."

    const banner = website.banner
    const bannerText =
      banner?.enabled && banner.text?.trim()
        ? banner.text.trim()
        : null
    const bannerAlign = banner?.textAlign === "left" || banner?.textAlign === "right" ? banner.textAlign : "center"

    return (
      <div className="min-h-full bg-background text-foreground" style={cssVars}>
        {bannerText ? (
          <div className="bg-primary text-primary-foreground border-primary/20 border-b">
            <p
              className={`px-4 py-2 text-xs font-medium md:text-sm ${
                bannerAlign === "left" ? "text-left" : bannerAlign === "right" ? "text-right" : "text-center"
              }`}
            >
              {bannerText}
            </p>
          </div>
        ) : null}
        <header className="border-b">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
            <div className="flex min-w-0 items-center gap-3">
              {school.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={school.logoUrl} alt="" className="size-10 rounded-md object-contain" />
              ) : null}
              <div className="min-w-0">
                <p className="truncate font-semibold">{school.name}</p>
                <p className="text-muted-foreground truncate text-xs">
                  Standard website · Admissions {context.academicYearName ?? ""}
                </p>
              </div>
            </div>
            {context.navActions}
          </div>
        </header>
        <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8">
          <section className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight">{headline}</h1>
            <p className="text-muted-foreground max-w-2xl text-base leading-relaxed">{subheadline}</p>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={context.admissionsOpen ? "active" : "applications closed"} />
              {context.admissionStartDate ? (
                <span className="text-muted-foreground text-sm">
                  {context.formatDate(context.admissionStartDate)} – {context.formatDate(context.admissionEndDate)}
                </span>
              ) : null}
            </div>
            {hero?.primaryCtaLabel ? (
              <p className="text-muted-foreground text-sm">Primary action: {hero.primaryCtaLabel}</p>
            ) : null}
          </section>

          {intro?.enabled !== false && intro?.body ? (
            <section>
              <h2 className="mb-2 text-xl font-semibold">{intro.title ?? "About"}</h2>
              <p className="text-muted-foreground leading-relaxed">{intro.body}</p>
            </section>
          ) : null}

          <section className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Admission information</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground space-y-2 text-sm">
                <p>
                  Eligible classes:{" "}
                  {context.eligibleClassNames?.length ? context.eligibleClassNames.join(", ") : "Not configured yet"}
                </p>
                {context.applicationFeesEnabled ? (
                  <p>Application fees are required for each child application.</p>
                ) : (
                  <p>No application fee is configured for this admission cycle.</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Contact</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground space-y-1 text-sm">
                {school.email ? <p>{school.email}</p> : null}
                {school.phone ? <p>{school.phone}</p> : null}
                {school.address ? <p>{school.address}</p> : null}
              </CardContent>
            </Card>
          </section>
          <p className="text-muted-foreground text-xs">
            Full multi-page preview is on Public website → Preview. This panel shows a compact preview snapshot.
          </p>
        </main>
      </div>
    )
  }

  const visibleSections = website.sections.filter((s) => s.enabled !== false)
  const hero = visibleSections.find((s) => s.type === "hero")
  const about = visibleSections.find((s) => s.type === "about")
  const announcement = visibleSections.find((s) => s.type === "announcement")
  const gallery = visibleSections.find((s) => s.type === "gallery")
  const testimonials = visibleSections.find((s) => s.type === "testimonials")

  return (
    <div className="min-h-full bg-background text-foreground" style={cssVars}>
      {announcement && typeof announcement.text === "string" ? (
        <div className="border-b bg-muted px-4 py-2 text-center text-sm">{announcement.text}</div>
      ) : null}
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {school.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={school.logoUrl} alt="" className="size-10 rounded-md object-contain" />
            ) : null}
            <div className="min-w-0">
              <p className="truncate font-semibold">{school.name}</p>
              <p className="text-muted-foreground truncate text-xs">Admissions {context.academicYearName ?? ""}</p>
            </div>
          </div>
          {context.navActions}
        </div>
      </header>
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8">
        <section className="space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight">
            {hero && typeof hero.headline === "string" ? hero.headline : `Admissions at ${school.name}`}
          </h1>
          <p className="text-muted-foreground max-w-2xl text-base leading-relaxed">
            {hero && typeof hero.subheadline === "string"
              ? hero.subheadline
              : "Review admission details and submit an application for your child online."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={context.admissionsOpen ? "active" : "applications closed"} />
            {context.admissionStartDate ? (
              <span className="text-muted-foreground text-sm">
                {context.formatDate(context.admissionStartDate)} – {context.formatDate(context.admissionEndDate)}
              </span>
            ) : null}
          </div>
        </section>

        {about && typeof about.body === "string" ? (
          <section>
            <h2 className="mb-2 text-xl font-semibold">{typeof about.title === "string" ? about.title : "About"}</h2>
            <p className="text-muted-foreground leading-relaxed">{about.body}</p>
          </section>
        ) : null}

        {gallery && Array.isArray(gallery.imageKeys) && gallery.imageKeys.length > 0 ? (
          <section>
            <h2 className="mb-2 text-xl font-semibold">
              {typeof gallery.title === "string" ? gallery.title : "Gallery"}
            </h2>
            <p className="text-muted-foreground text-sm">{gallery.imageKeys.length} image(s) configured.</p>
          </section>
        ) : null}

        {testimonials && Array.isArray(testimonials.items) && testimonials.items.length > 0 ? (
          <section className="grid gap-3 md:grid-cols-2">
            {(testimonials.items as { quote: string; author: string }[]).map((item) => (
              <Card key={`${item.author}-${item.quote.slice(0, 12)}`}>
                <CardContent className="p-4 text-sm">
                  <p className="italic">&ldquo;{item.quote}&rdquo;</p>
                  <p className="text-muted-foreground mt-2 text-xs">- {item.author}</p>
                </CardContent>
              </Card>
            ))}
          </section>
        ) : null}

        <section className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Admission information</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground space-y-2 text-sm">
              <p>
                Eligible classes:{" "}
                {context.eligibleClassNames?.length ? context.eligibleClassNames.join(", ") : "Not configured yet"}
              </p>
              {context.applicationFeesEnabled ? (
                <p>Application fees are required for each child application.</p>
              ) : (
                <p>No application fee is configured for this admission cycle.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contact</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground space-y-1 text-sm">
              {school.email ? <p>{school.email}</p> : null}
              {school.phone ? <p>{school.phone}</p> : null}
              {school.address ? <p>{school.address}</p> : null}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}