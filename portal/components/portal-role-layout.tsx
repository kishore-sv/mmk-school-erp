"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"
import { IconHeadset } from "@tabler/icons-react"

import { AppCrumbs } from "@/components/app-crumbs"
import { NotificationBell } from "@/components/realtime/notification-bell"
import { PortalRealtimeProvider } from "@/components/realtime/realtime-provider"
import { PortalSessionProvider } from "@/components/portal-session-provider"
import { PortalFeatureRouteGuard } from "@/components/portal-feature-route-guard"
import { PortalFeatureEntitlementsProvider } from "@/lib/feature-entitlements"
import { NavSearchProvider } from "@/components/sidebar-search"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip"
import { cn } from "@/lib/utils"

function portalHelpHref(pathname: string): string | null {
  const role = pathname.split("/").filter(Boolean)[0]
  if (role === "teacher" || role === "student" || role === "parent") {
    return `/${role}/help`
  }
  return null
}

function PortalHelpHeaderButton() {
  const pathname = usePathname()
  const href = portalHelpHref(pathname)
  if (!href) {
    return null
  }
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            nativeButton={false}
            className="shrink-0"
            render={<Link href={href} />}
          />
        }
      >
        <IconHeadset className="size-4" />
        <span className="sr-only">Help</span>
      </TooltipTrigger>
      <TooltipContent>
        <p>Get help with your account</p>
      </TooltipContent>
    </Tooltip>
  )
}

function isPortalChatRoute(pathname: string): boolean {
  return /\/(teacher|parent)\/communication\/?$/.test(pathname)
}

export function PortalRoleLayout({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  const pathname = usePathname()
  const chatSurface = isPortalChatRoute(pathname)

  return (
    <PortalSessionProvider>
      <PortalFeatureEntitlementsProvider>
      <PortalRealtimeProvider>
        <SidebarProvider>
          <NavSearchProvider>
            {sidebar}
            <SidebarInset className="h-svh max-h-svh min-h-0 min-w-0 overflow-hidden">
              <header className="relative z-50 flex h-14 shrink-0 items-center gap-2 overflow-visible border-b bg-background px-4">
                <SidebarTrigger className="-ml-1" />
                <Separator orientation="vertical" className="mr-2 h-4! w-px! shrink-0 self-center! bg-border" />
                <div className="min-w-0 flex-1 overflow-hidden">
                  <AppCrumbs />
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  <PortalHelpHeaderButton />
                  <NotificationBell />
                </div>
              </header>
              <div
                className={cn(
                  "flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden p-4 md:p-6",
                  chatSurface ? "gap-0 overflow-hidden" : "gap-6 overflow-y-auto",
                )}
              >
                <PortalFeatureRouteGuard>{children}</PortalFeatureRouteGuard>
              </div>
            </SidebarInset>
          </NavSearchProvider>
        </SidebarProvider>
      </PortalRealtimeProvider>
      </PortalFeatureEntitlementsProvider>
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