"use client"

import { usePathname } from "next/navigation"

import { NavMain } from "@/components/nav-main"
import { PortalNavUser } from "@/components/portal-nav-user"
import { PortalSidebarBrand } from "@/components/portal-sidebar-brand"
import { SidebarSearch } from "@/components/sidebar-search"
import { SidebarNavSkeleton } from "@/components/sidebar-skeleton"
import { studentNavigation } from "@/lib/navigation"
import { usePortalFeatureEntitlements } from "@/lib/feature-entitlements"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

export function StudentSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const { ready: featuresReady, isRouteEnabled } = usePortalFeatureEntitlements()
  const items = studentNavigation
    .filter((item) => isRouteEnabled("student", item.url))
    .map((item) => ({
    ...item,
    isActive: pathname === item.url || (item.url !== "/student" && pathname.startsWith(`${item.url}/`)),
  }))

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <PortalSidebarBrand />
      </SidebarHeader>
      <SidebarContent>
        <SidebarSearch placeholder="Search student…" />
        {featuresReady ? <NavMain groupLabel="Student" items={items} /> : <SidebarNavSkeleton />}
      </SidebarContent>
      <SidebarFooter>
        <PortalNavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}