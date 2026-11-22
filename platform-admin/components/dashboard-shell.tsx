"use client"

import type { ReactNode } from "react"

import { BreadcrumbProvider, HeaderCrumbs } from "@/components/page-crumbs"
import { HeaderNavSearch, NavSearchProvider } from "@/components/sidebar-search"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"

export function DashboardShell({
  sidebar,
  children,
}: {
  sidebar: ReactNode
  children: ReactNode
}) {
  return (
    <SidebarProvider>
      <NavSearchProvider>
        {sidebar}
        <SidebarInset>
          <BreadcrumbProvider>
            <header className="flex h-14 items-center gap-2 border-b px-4">
              <SidebarTrigger />
              <Separator
                orientation="vertical"
                className="mr-2 h-4! w-px! shrink-0 self-center! bg-border"
              />
              <HeaderCrumbs />
              <HeaderNavSearch placeholder="Search platform…" className="ml-auto max-w-44 min-w-32" />
            </header>
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
          </BreadcrumbProvider>
        </SidebarInset>
      </NavSearchProvider>
    </SidebarProvider>
  )
}