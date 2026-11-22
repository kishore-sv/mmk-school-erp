"use client"

import type { ReactNode } from "react"

import { AppCrumbs } from "@/components/app-crumbs"
import { HeaderNavSearch, NavSearchProvider } from "@/components/sidebar-search"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"

export function PortalFrame({
  sidebar,
  title,
  description,
}: {
  sidebar: ReactNode
  title: string
  description: string
}) {
  return (
    <SidebarProvider>
      <NavSearchProvider>
        {sidebar}
        <SidebarInset>
          <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 h-4! w-px! shrink-0 self-center! bg-border"
            />
            <AppCrumbs />
            <HeaderNavSearch placeholder="Search…" className="ml-auto max-w-44 min-w-32" />
          </header>
          <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              <p className="text-muted-foreground mt-1 text-sm">{description}</p>
            </div>
          </div>
        </SidebarInset>
      </NavSearchProvider>
    </SidebarProvider>
  )
}