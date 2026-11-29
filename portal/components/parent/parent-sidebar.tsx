"use client"

import { usePathname } from "next/navigation"

import { ChildProfileSwitcher } from "@/components/child-profile-switcher"
import { NavMain } from "@/components/nav-main"
import { PortalNavUser } from "@/components/portal-nav-user"
import { PortalSidebarBrand } from "@/components/portal-sidebar-brand"
import { SidebarSearch } from "@/components/sidebar-search"
import { parentNavigation } from "@/lib/navigation"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

export function ParentSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const items = parentNavigation.map((item) => ({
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
        <NavMain groupLabel="Parent" items={items} />
      </SidebarContent>
      <SidebarFooter>
        <PortalNavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}