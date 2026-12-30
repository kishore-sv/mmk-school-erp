"use client"

import Link from "next/link"
import { useState } from "react"

import { usePortalSession } from "@/components/portal-session-provider"
import { SidebarProfileSkeleton } from "@/components/sidebar-skeleton"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { homeForRole } from "@/lib/navigation"

const roleLabel = {
  teacher: "Teacher portal",
  student: "Student portal",
  parent: "Parent portal",
} as const

export function PortalSidebarBrand() {
  const { user, ready } = usePortalSession()
  const role = user?.role
  const href = role ? homeForRole(role) : "/"
  const schoolName = user?.schoolName ?? "School portal"
  const logoUrl = user?.schoolLogoUrl
  const [logoFailed, setLogoFailed] = useState(false)
  const initials =
    schoolName
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "SC"

  if (!ready) {
    return <SidebarProfileSkeleton />
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton size="lg" render={<Link href={href} />}>
          {logoUrl && !logoFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt=""
              className="size-8 shrink-0 rounded-md border object-contain"
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <div className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-md text-xs font-medium">
              {initials}
            </div>
          )}
          <div className="grid flex-1 text-left text-sm leading-tight">
            <span className="truncate font-semibold">{schoolName}</span>
            <span className="truncate text-xs text-muted-foreground">
              {role ? roleLabel[role] : "Portal"}
            </span>
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}