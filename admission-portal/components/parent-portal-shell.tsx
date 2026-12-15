"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { CSSProperties, ReactNode } from "react"
import {
  IconCreditCard,
  IconFileDescription,
  IconLayoutDashboard,
  IconMessage,
  IconSchool,
} from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import type { PortalThemeTokens } from "@/lib/admission-types"
import { themeStyleProps } from "@/lib/public-site/theme"
import { ApplicantNavUserMenu } from "@/features/auth/applicant-nav-user"
import { useApplicantProfile } from "@/features/auth/use-applicant-profile"

const NAV = [
  { href: "/portal", label: "Dashboard", icon: IconLayoutDashboard, exact: true },
  { href: "/portal/applications", label: "Applications", icon: IconFileDescription },
  { href: "/portal/queries", label: "Queries", icon: IconMessage },
  { href: "/portal/payments", label: "My Payments", icon: IconCreditCard },
]

export function ParentPortalShell({
  children,
  schoolName,
  logoUrl,
  feesEnabled,
  portalTheme,
}: {
  children: ReactNode
  schoolName: string
  logoUrl: string | null
  feesEnabled: boolean
  portalTheme: PortalThemeTokens
}) {
  const pathname = usePathname()
  const items = NAV.filter((item) => (item.href === "/portal/payments" ? feesEnabled : true))
  const { email } = useApplicantProfile()

  const themeStyle = themeStyleProps(portalTheme) as CSSProperties

  return (
    <div className="min-h-svh bg-background text-foreground md:grid md:grid-cols-[240px_1fr]" style={themeStyle}>
      <aside className="flex flex-col border-b md:min-h-svh md:border-b-0 md:border-r">
        <div className="flex h-14 items-center gap-2 border-b px-4">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="size-9 shrink-0 rounded-md object-contain" />
          ) : (
            <span className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-md">
              <IconSchool className="size-5" aria-hidden />
            </span>
          )}
          <span className="min-w-0 truncate font-semibold">{schoolName}</span>
        </div>
        <nav className="flex flex-col gap-1 p-2 md:flex-1">
          {items.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`)
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-primary font-medium text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto border-t p-2">
          {email ? <ApplicantNavUserMenu email={email} variant="sidebar" /> : null}
        </div>
      </aside>
      <div className="min-w-0 p-4 md:p-6">{children}</div>
    </div>
  )
}