"use client"

import { usePathname } from "next/navigation"

import { ChildProfileSwitcher } from "@/components/child-profile-switcher"
import { NavMain } from "@/components/nav-main"
import { PortalNavUser } from "@/components/portal-nav-user"
import { PortalSidebarBrand } from "@/components/portal-sidebar-brand"
import { SidebarSearch } from "@/components/sidebar-search"
import { SidebarNavSkeleton } from "@/components/sidebar-skeleton"
import { parentNavigation } from "@/lib/navigation"
import { usePortalFeatureEntitlements } from "@/lib/feature-entitlements"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

export function ParentSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const { ready: featuresReady, isRouteEnabled } = usePortalFeatureEntitlements()
  const items = parentNavigation
    .filter((item) => isRouteEnabled("parent", item.url))
    .map((item) => ({
    ...item,
    isActive: pathname === item.url || (item.url !== "/parent" && pathname.startsWith(`${item.url}/`)),
  }))

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="gap-2">
        <PortalSidebarBrand />
        <ChildProfileSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <SidebarSearch placeholder="Search parent…" />
        {featuresReady ? <NavMain groupLabel="Parent" items={items} /> : <SidebarNavSkeleton />}
      </SidebarContent>
      <SidebarFooter>
        <PortalNavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}