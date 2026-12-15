import Link from "next/link"
import { IconChevronRight } from "@tabler/icons-react"

import { HeroApplyButton } from "@/features/auth/hero-apply-button"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { PublicSiteAdmissionContext, PublicSitePublishedWebsite, PublicSiteSchool } from "@/lib/public-site"

type Props = {
  school: PublicSiteSchool
  website: PublicSitePublishedWebsite
  context: PublicSiteAdmissionContext
}

function splitHeadline(headline: string): { lead: string; title: string } {
  const lines = headline
    .split(/\n|<br\s*\/?>/i)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length >= 2) {
    return { lead: lines[0].toUpperCase(), title: lines.slice(1).join(" ").toUpperCase() }
  }
  const words = headline.trim().split(/\s+/)
  if (words.length > 4) {
    const splitAt = Math.ceil(words.length / 2)
    return {
      lead: words.slice(0, splitAt).join(" ").toUpperCase(),
      title: words.slice(splitAt).join(" ").toUpperCase(),
    }
  }
  const shortName = words.slice(0, Math.min(2, words.length)).join(" ")
  return {
    lead: `Welcome to ${shortName}`.toUpperCase(),
    title: headline.trim().toUpperCase(),
  }
}

function heroCopy(website: PublicSitePublishedWebsite, school: PublicSiteSchool) {
  const headline = website.home.hero.headline?.trim() || school.name
  const lines = headline
    .split(/\n|<br\s*\/?>/i)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length >= 2) {
    return { lead: lines[0].toUpperCase(), title: lines.slice(1).join(" ").toUpperCase() }
  }
  const tagline = website.branding.tagline?.trim()
  if (tagline) {
    return { lead: tagline.toUpperCase(), title: headline.toUpperCase() }
  }
  return splitHeadline(headline)
}

export function HomeHero({ school, website, context }: Props) {
  const { hero } = website.home
  const heroImage = hero.imageUrl || school.bannerUrl
  const { lead, title } = heroCopy(website, school)
  const readMoreHref = website.home.introduction.readMoreHref || "/about"

  const primaryLabel = context.admissionsOpen ? hero.primaryCtaLabel : "Admission information"

  return (
    <section className="relative min-h-[min(72vh,720px)] w-full overflow-hidden border-b">
      {heroImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={heroImage}
          alt=""
          className="absolute inset-0 size-full object-cover"
          decoding="async"
          fetchPriority="high"
        />
      ) : (
        <div
          className="absolute inset-0 bg-gradient-to-br from-[color-mix(in_oklch,var(--primary)_85%,black)] via-[color-mix(in_oklch,var(--primary)_55%,black)] to-[color-mix(in_oklch,var(--muted)_40%,black)]"
          aria-hidden
        />
      )}
      <div
        className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/25"
        aria-hidden
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" aria-hidden />

      <div className="relative mx-auto flex min-h-[min(72vh,720px)] max-w-6xl flex-col justify-center px-4 py-16 md:py-20">
        <div className="max-w-2xl text-white">
          <p className="text-sm font-semibold tracking-[0.22em] uppercase opacity-95 md:text-base">{lead}</p>
          <h1 className="mt-3 text-3xl font-bold tracking-[0.06em] uppercase text-balance sm:text-4xl md:text-5xl lg:text-[3.25rem] lg:leading-[1.08]">
            {title}
          </h1>
          {hero.description ? (
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/90 md:text-lg">{hero.description}</p>
          ) : null}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={readMoreHref}
              className={cn(
                buttonVariants(),
                "h-11 rounded-sm px-6 text-sm font-semibold tracking-wide uppercase",
              )}
            >
              {hero.secondaryCtaLabel?.trim() || "Read more"}
              <IconChevronRight className="size-4" aria-hidden />
            </Link>
            {context.admissionsOpen ? (
              <HeroApplyButton label={primaryLabel} />
            ) : (
              <Link
                href="/admissions"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-11 rounded-sm border-white/40 bg-white/10 px-6 text-sm font-semibold tracking-wide text-white uppercase backdrop-blur-sm hover:bg-white/20 hover:text-white",
                )}
              >
                {primaryLabel}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}