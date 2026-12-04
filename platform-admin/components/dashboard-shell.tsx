"use client"

import type { ReactNode } from "react"

import { BreadcrumbProvider, HeaderCrumbs } from "@/components/page-crumbs"
import { NotificationBell } from "@/components/realtime/notification-bell"
import { PlatformRealtimeProvider } from "@/components/realtime/realtime-provider"
import { NavSearchProvider } from "@/components/sidebar-search"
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
    <PlatformRealtimeProvider>
    <SidebarProvider>
      <NavSearchProvider>
        {sidebar}
        <SidebarInset className="min-h-svh min-w-0 overflow-hidden">
          <BreadcrumbProvider>
            <header className="relative z-50 flex h-14 shrink-0 items-center gap-2 overflow-visible border-b bg-background px-4">
              <SidebarTrigger className="-ml-1" />
              <Separator
                orientation="vertical"
                className="mr-2 h-4! w-px! shrink-0 self-center! bg-border"
              />
              <div className="min-w-0 flex-1 overflow-hidden">
                <HeaderCrumbs />
              </div>
              <div className="ml-auto shrink-0">
                <NotificationBell />
              </div>
            </header>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto p-4 md:p-6">
              {children}
            </div>
          </BreadcrumbProvider>
        </SidebarInset>
      </NavSearchProvider>
    </SidebarProvider>
    </PlatformRealtimeProvider>
  )
}