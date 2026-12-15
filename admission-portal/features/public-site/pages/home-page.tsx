import Link from "next/link"
import {
  IconAward,
  IconBook,
  IconBuildingCommunity,
  IconShield,
  IconUsers,
} from "@tabler/icons-react"
import { homeGalleryPreviewItems, type PublicSiteAdmissionContext, type PublicSitePublishedWebsite, type PublicSiteSchool } from "@/lib/public-site"

import { HomeHero } from "@/features/public-site/home-hero"
import { ApplyOnlineButton } from "@/features/auth/apply-online-button"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatDisplayDate } from "@/lib/format-display-date"

const ICONS = {
  school: IconBuildingCommunity,
  shield: IconShield,
  users: IconUsers,
  book: IconBook,
  award: IconAward,
} as const

type Props = {
  school: PublicSiteSchool
  website: PublicSitePublishedWebsite
  context: PublicSiteAdmissionContext
}

export function HomePage({ school, website, context }: Props) {
  const home = website.home
  const galleryPreviewItems = homeGalleryPreviewItems(website)

  return (
    <div className="flex flex-col">
      {home.hero.enabled ? <HomeHero school={school} website={website} context={context} /> : null}

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-10">
        {home.introduction.enabled ? (
          <section className="grid gap-6 md:grid-cols-[1.15fr_0.85fr] md:items-start">
            <div>
              <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{home.introduction.title}</h2>
              <p className="text-muted-foreground mt-4 text-base leading-relaxed md:text-lg">{home.introduction.body}</p>
              <Link
                className="text-primary mt-5 inline-flex items-center gap-1 text-sm font-semibold tracking-wide uppercase hover:underline"
                href={home.introduction.readMoreHref}
              >
                Read more
              </Link>
            </div>
          </section>
        ) : null}

        {home.whyChoose.enabled ? (
          <section>
            <h2 className="mb-4 text-2xl font-semibold">{home.whyChoose.title}</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {home.whyChoose.cards.filter((card) => card.enabled).map((card) => {
                const Icon = ICONS[card.iconKey as keyof typeof ICONS] ?? IconBuildingCommunity
                return (
                  <Card key={card.id}>
                    <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                      <span className="bg-muted text-primary flex size-10 shrink-0 items-center justify-center rounded-md">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <CardTitle className="text-base">{card.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-muted-foreground text-sm leading-relaxed">{card.description}</p>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </section>
        ) : null}

        {home.academicsHighlight.enabled ? (
          <section className="rounded-xl border p-6">
            <h2 className="text-xl font-semibold">{home.academicsHighlight.title}</h2>
            <p className="text-muted-foreground mt-2 max-w-3xl leading-relaxed">{home.academicsHighlight.body}</p>
            <Link className="mt-3 inline-block text-sm font-medium underline-offset-4 hover:underline" href="/academics">
              Academics
            </Link>
          </section>
        ) : null}

        {home.facilitiesHighlight.enabled ? (
          <section className="rounded-xl border p-6">
            <h2 className="text-xl font-semibold">{home.facilitiesHighlight.title}</h2>
            <p className="text-muted-foreground mt-2 max-w-3xl leading-relaxed">{home.facilitiesHighlight.body}</p>
            <Link className="mt-3 inline-block text-sm font-medium underline-offset-4 hover:underline" href="/facilities">
              Explore facilities
            </Link>
          </section>
        ) : null}

        {home.achievements.enabled && home.achievements.items.length > 0 ? (
          <section>
            <h2 className="mb-4 text-2xl font-semibold">{home.achievements.title}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {home.achievements.items.map((item) => (
                <Card key={item.id}>
                  <CardContent className="p-4">
                    <p className="font-medium">{item.title}</p>
                    {item.year ? <p className="text-muted-foreground text-xs">{item.year}</p> : null}
                    <p className="text-muted-foreground mt-2 text-sm">{item.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        ) : null}

        {home.announcements.enabled && website.announcements.length > 0 ? (
          <section>
            <h2 className="mb-4 text-2xl font-semibold">{home.announcements.title}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {website.announcements.slice(0, 4).map((item) => (
                <Card key={item.id}>
                  <CardContent className="space-y-2 p-4">
                    <p className="font-medium">{item.title}</p>
                    {item.publishAt ? (
                      <p className="text-muted-foreground text-xs">{formatDisplayDate(item.publishAt)}</p>
                    ) : null}
                    <p className="text-muted-foreground line-clamp-3 text-sm">{item.body}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        ) : null}

        {home.galleryPreview.enabled ? (
          <section>
            <div className="mb-4 flex items-end justify-between gap-2">
              <h2 className="text-2xl font-semibold">{home.galleryPreview.title}</h2>
              <Link className="text-sm font-medium underline-offset-4 hover:underline" href="/gallery">
                View gallery
              </Link>
            </div>
            {galleryPreviewItems.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {galleryPreviewItems.map((item) => (
                  <Link
                    key={item.id}
                    href="/gallery"
                    className="aspect-square overflow-hidden rounded-lg border bg-muted transition-opacity hover:opacity-95"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={item.alt || item.caption}
                      className="size-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">Gallery photos will appear here after you upload images and publish the website.</p>
            )}
          </section>
        ) : null}

        {home.testimonials.enabled && website.testimonials.length > 0 ? (
          <section>
            <h2 className="mb-4 text-2xl font-semibold">{home.testimonials.title}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {website.testimonials.slice(0, 4).map((item) => (
                <Card key={item.id}>
                  <CardContent className="flex gap-4 p-4 text-sm">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt=""
                        className="size-14 shrink-0 rounded-full border object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <p className="leading-relaxed">&ldquo;{item.body}&rdquo;</p>
                      <p className="text-muted-foreground mt-3 text-xs">
                        - {item.displayName}
                        {item.relationship ? `, ${item.relationship}` : ""}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        ) : null}

        {home.admissionsCta.enabled ? (
          <section className="rounded-xl border bg-muted/30 p-6 md:p-8">
            <h2 className="text-2xl font-semibold">{home.admissionsCta.title}</h2>
            <p className="text-muted-foreground mt-2 max-w-2xl">{home.admissionsCta.body}</p>
            <div className="mt-4">
              {context.admissionsOpen ? (
                <ApplyOnlineButton label={home.hero.primaryCtaLabel} />
              ) : (
                <Link className={buttonVariants({ variant: "outline" })} href="/admissions">
                  Admission information
                </Link>
              )}
            </div>
          </section>
        ) : null}

        {home.contactStrip.enabled ? (
          <section className="grid gap-4 rounded-xl border p-6 md:grid-cols-2">
            <div>
              <h2 className="text-xl font-semibold">{home.contactStrip.title}</h2>
              <div className="text-muted-foreground mt-2 space-y-1 text-sm">
                {school.address ? <p>{school.address}</p> : null}
                {school.phone ? <p>{school.phone}</p> : null}
                {school.email ? <p>{school.email}</p> : null}
              </div>
            </div>
            <div className="flex items-end">
              <Link className={buttonVariants({ variant: "outline" })} href="/contact">
                Contact us
              </Link>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  )
}