"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"
import {
  IconCreditCard,
  IconFileDescription,
  IconLayoutDashboard,
  IconLogout,
  IconMessage,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { clearApplicantToken } from "@/lib/applicant-session"

const NAV = [
  { href: "/portal", label: "Dashboard", icon: IconLayoutDashboard },
  { href: "/portal/applications", label: "Applications", icon: IconFileDescription },
  { href: "/portal/queries", label: "Queries", icon: IconMessage },
  { href: "/portal/payments", label: "My Payments", icon: IconCreditCard },
]

export function ParentPortalShell({
  children,
  schoolName,
  feesEnabled,
}: {
  children: ReactNode
  schoolName: string
  feesEnabled: boolean
}) {
  const pathname = usePathname()
  const items = NAV.filter((item) => (item.href === "/portal/payments" ? feesEnabled : true))

  return (
    <div className="min-h-svh bg-background md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b md:border-b-0 md:border-r">
        <div className="flex h-14 items-center border-b px-4 font-semibold">{schoolName}</div>
        <nav className="flex flex-col gap-1 p-2">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                  active ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="p-2">
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => {
              clearApplicantToken()
              window.location.href = "/login"
            }}
          >
            <IconLogout className="size-4" />
            Sign out
          </Button>
        </div>
      </aside>
      <div className="min-w-0 p-4 md:p-6">{children}</div>
    </div>
  )
}