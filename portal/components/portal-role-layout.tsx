"use client"

import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

import { AppCrumbs } from "@/components/app-crumbs"
import { PortalSessionProvider } from "@/components/portal-session-provider"
import { NavSearchProvider } from "@/components/sidebar-search"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"

export function PortalRoleLayout({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  return (
    <PortalSessionProvider>
      <SidebarProvider>
        <NavSearchProvider>
          {sidebar}
          <SidebarInset className="min-h-svh min-w-0 overflow-hidden">
            <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
              <SidebarTrigger className="-ml-1" />
              <Separator orientation="vertical" className="mr-2 h-4! w-px! shrink-0 self-center! bg-border" />
              <AppCrumbs />
            </header>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto p-4 md:p-6">
              {children}
            </div>
          </SidebarInset>
        </NavSearchProvider>
      </SidebarProvider>
    </PortalSessionProvider>
  )
}

export function useNavItems<T extends { title: string; url: string; icon: ReactNode }>(
  items: T[],
): (T & { isActive: boolean })[] {
  const pathname = usePathname()
  return items.map((item) => ({
    ...item,
    isActive: pathname === item.url || (item.url !== pathname.split("/").slice(0, 2).join("/") && pathname.startsWith(`${item.url}/`)),
  }))
}