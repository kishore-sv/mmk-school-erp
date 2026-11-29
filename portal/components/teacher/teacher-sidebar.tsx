"use client"

import { usePathname } from "next/navigation"

import { NavMain } from "@/components/nav-main"
import { PortalNavUser } from "@/components/portal-nav-user"
import { PortalSidebarBrand } from "@/components/portal-sidebar-brand"
import { SidebarSearch } from "@/components/sidebar-search"
import { teacherNavigation } from "@/lib/navigation"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

export function TeacherSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const items = teacherNavigation.map((item) => ({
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
        <NavMain groupLabel="Teacher" items={items} />
      </SidebarContent>
      <SidebarFooter>
        <PortalNavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}