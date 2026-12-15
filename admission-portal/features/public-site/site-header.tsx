"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import {
  IconMenu2,
  IconSchool,
  IconX,
} from "@tabler/icons-react"
import {
  pagePath,
  type PublicSiteAdmissionContext,
  type PublicSitePublishedWebsite,
  type PublicSiteSchool,
  visibleNavigation,
} from "@/lib/public-site"

import { ApplicantPublicNavAuth } from "@/features/auth/applicant-public-nav-auth"
import { StatusBadge } from "@/components/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Props = {
  school: PublicSiteSchool
  website: PublicSitePublishedWebsite
  context: PublicSiteAdmissionContext
}

export function SiteHeader({ school, website, context }: Props) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const nav = visibleNavigation(website)
  const isHome = pathname === "/"

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  const applyVisible = context.admissionsOpen

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 md:py-3">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          {website.branding.showLogoInHeader && school.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={school.logoUrl} alt="" width={44} height={44} className="size-11 rounded-md object-contain" decoding="async" />
          ) : (
            <span className="bg-muted text-muted-foreground flex size-11 items-center justify-center rounded-md">
              <IconSchool className="size-6" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-wide uppercase sm:text-base">{school.name}</p>
            {website.branding.tagline ? (
              <p className="text-muted-foreground hidden truncate text-[11px] tracking-wide uppercase sm:block">
                {website.branding.tagline}
              </p>
            ) : null}
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {nav.map((item) => {
            const href = pagePath(item.pageId)
            const active = pathname === href || (href !== "/" && pathname.startsWith(href))
            return (
              <Link
                key={item.pageId}
                href={href}
                className={cn(
                  "px-2.5 py-2 text-xs font-semibold tracking-[0.12em] uppercase transition-colors xl:px-3 xl:text-[13px]",
                  active ? "text-primary" : "text-foreground/80 hover:text-primary",
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {!isHome && context.admissionsOpen ? <StatusBadge value="active" /> : null}
          <ApplicantPublicNavAuth
            admissionsOpen={applyVisible}
            signInClassName="h-8 rounded-sm px-3 text-xs font-semibold tracking-wide uppercase"
            signUpClassName="h-8 rounded-sm px-3 text-xs font-bold tracking-wide uppercase"
          />
        </div>

        <button
          type="button"
          className="text-foreground inline-flex size-10 items-center justify-center rounded-md border lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-site-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <IconX className="size-5" /> : <IconMenu2 className="size-5" />}
          <span className="sr-only">Menu</span>
        </button>
      </div>

      {open ? (
        <div id="mobile-site-nav" className="border-t bg-background px-4 py-3 lg:hidden">
          <div className="mb-3 flex flex-wrap gap-2">
            {context.admissionsOpen ? <StatusBadge value="active" /> : <StatusBadge value="applications closed" />}
          </div>
          <nav className="flex flex-col gap-1" aria-label="Mobile primary">
            {nav.map((item) => (
              <Link
                key={item.pageId}
                href={pagePath(item.pageId)}
                className="rounded-md px-3 py-2 text-sm font-medium hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <ApplicantPublicNavAuth
            admissionsOpen={applyVisible}
            signUpLabel={website.home.hero.primaryCtaLabel || "Apply"}
            className="mt-4 flex-col items-stretch [&_button]:w-full"
          />
        </div>
      ) : null}
    </header>
  )
}