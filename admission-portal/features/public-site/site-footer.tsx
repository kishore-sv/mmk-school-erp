import Link from "next/link"
import {
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandX,
  IconBrandYoutube,
} from "@tabler/icons-react"
import { pagePath, visibleNavigation, type PublicSitePublishedWebsite, type PublicSiteSchool, type PublicSiteSettings } from "@/lib/public-site"

type Props = {
  school: PublicSiteSchool
  website: PublicSitePublishedWebsite
  settings?: PublicSiteSettings
}

const SOCIAL_ICONS: Record<string, typeof IconBrandFacebook> = {
  facebook: IconBrandFacebook,
  instagram: IconBrandInstagram,
  youtube: IconBrandYoutube,
  linkedin: IconBrandLinkedin,
  x: IconBrandX,
  twitter: IconBrandX,
}

export function SiteFooter({ school, website, settings }: Props) {
  const nav = visibleNavigation(website).filter((item) => item.pageId !== "home")
  const social = (settings?.socialLinks ?? []).filter((link) => link.url?.trim())

  return (
    <footer className="border-t bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            {website.branding.showLogoInFooter && school.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={school.logoUrl} alt="" width={40} height={40} className="size-10 rounded-md object-contain" decoding="async" />
            ) : null}
            <p className="font-semibold">{school.name}</p>
          </div>
          {website.branding.tagline ? <p className="text-muted-foreground text-sm">{website.branding.tagline}</p> : null}
          <p className="text-muted-foreground text-xs">
            Powered by{" "}
            <a className="underline-offset-4 hover:underline" href="https://www.mmkerp.com" rel="noopener noreferrer" target="_blank">
              MMK ERP
            </a>
          </p>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Quick links</p>
          <ul className="text-muted-foreground space-y-1 text-sm">
            {nav.map((item) => (
              <li key={item.pageId}>
                <Link className="hover:text-foreground" href={pagePath(item.pageId)}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold">Contact</p>
          {school.address ? <p className="text-muted-foreground">{school.address}</p> : null}
          {school.phone ? <p className="text-muted-foreground">{school.phone}</p> : null}
          {school.email ? (
            <p>
              <a className="text-muted-foreground hover:text-foreground" href={`mailto:${school.email}`}>
                {school.email}
              </a>
            </p>
          ) : null}
          {social.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-2">
              {social.map((link) => {
                const Icon = SOCIAL_ICONS[link.platform.toLowerCase()]
                if (!Icon) {
                  return null
                }
                return (
                  <a
                    key={link.platform}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border-border hover:bg-muted inline-flex size-9 items-center justify-center rounded-md border"
                    aria-label={link.platform}
                  >
                    <Icon className="size-4" aria-hidden />
                  </a>
                )
              })}
            </div>
          ) : null}
        </div>
      </div>
      <div className="border-t px-4 py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {school.name}. All rights reserved.
      </div>
    </footer>
  )
}