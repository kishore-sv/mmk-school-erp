"use client"

import { usePathname } from "next/navigation"

import { NavMain } from "@/components/nav-main"
import { PortalNavUser } from "@/components/portal-nav-user"
import { PortalSidebarBrand } from "@/components/portal-sidebar-brand"
import { SidebarSearch } from "@/components/sidebar-search"
import { SidebarNavSkeleton } from "@/components/sidebar-skeleton"
import { teacherNavigation } from "@/lib/navigation"
import { usePortalFeatureEntitlements } from "@/lib/feature-entitlements"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

export function TeacherSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const { ready: featuresReady, isRouteEnabled } = usePortalFeatureEntitlements()
  const items = teacherNavigation
    .filter((item) => isRouteEnabled("teacher", item.url))
    .map((item) => ({
    ...item,
    isActive: pathname === item.url || (item.url !== "/teacher" && pathname.startsWith(`${item.url}/`)),
  }))

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <PortalSidebarBrand />
      </SidebarHeader>
      <SidebarContent>
        <SidebarSearch placeholder="Search teacher…" />
        {featuresReady ? <NavMain groupLabel="Teacher" items={items} /> : <SidebarNavSkeleton />}
      </SidebarContent>
      <SidebarFooter>
        <PortalNavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}