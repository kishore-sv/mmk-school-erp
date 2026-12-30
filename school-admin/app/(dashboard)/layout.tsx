"use client"

import Link from "next/link"
import { IconHeadset } from "@tabler/icons-react"

import { AppSidebar } from "@/components/app-sidebar"
import { AuthorizationProvider } from "@/components/authorization-provider"
import { FeatureEntitlementsProvider } from "@/components/feature-entitlements-provider"
import { FeatureRouteGuard } from "@/components/feature-route-guard"
import { NotificationBell } from "@/components/realtime/notification-bell"
import { RealtimeProvider } from "@/components/realtime/realtime-provider"
import { RouteAccessGate } from "@/components/route-access-gate"
import { SuperAdminWelcomeDialog } from "@/components/super-admin-welcome-dialog"
import { BreadcrumbProvider, HeaderCrumbs } from "@/components/page-crumbs"
import { NavSearchProvider } from "@/components/sidebar-search"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthorizationProvider>
    <FeatureEntitlementsProvider>
    <RealtimeProvider>
    <SidebarProvider>
      <NavSearchProvider>
        <AppSidebar />
        <SidebarInset className="min-h-svh min-w-0 overflow-hidden">
          <BreadcrumbProvider>
            <header className="relative z-50 flex h-14 shrink-0 items-center gap-1.5 overflow-visible border-b bg-background px-3 md:gap-2 md:px-4">
              <SidebarTrigger className="-ml-1 shrink-0" />
              <Separator
                orientation="vertical"
                className="mr-1 hidden h-4! w-px! shrink-0 self-center! bg-border sm:block"
              />
              <div className="min-w-0 flex-1 overflow-hidden">
                <HeaderCrumbs />
              </div>
              <div className="flex shrink-0 items-center gap-0.5 md:gap-1">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button variant="ghost" size="icon" nativeButton={false} render={<Link href="/help" />} />
                    }
                  >
                    <IconHeadset />
                    <span className="sr-only">Help</span>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Get help with your school</p>
                  </TooltipContent>
                </Tooltip>
                <NotificationBell />
              </div>
            </header>
            <SuperAdminWelcomeDialog />
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto p-4 md:p-6">
              <RouteAccessGate>
                <FeatureRouteGuard>{children}</FeatureRouteGuard>
              </RouteAccessGate>
            </div>
          </BreadcrumbProvider>
        </SidebarInset>
      </NavSearchProvider>
    </SidebarProvider>
    </RealtimeProvider>
    </FeatureEntitlementsProvider>
    </AuthorizationProvider>
  )
}
