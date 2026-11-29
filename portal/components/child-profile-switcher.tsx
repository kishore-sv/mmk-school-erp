"use client"

import { IconSelector, IconUsers } from "@tabler/icons-react"

import { usePortalSession } from "@/components/portal-session-provider"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"

export function ChildProfileSwitcher() {
  const { user, selectChild } = usePortalSession()
  const { isMobile } = useSidebar()

  if (!user || user.role !== "parent") {
    return null
  }

  const children = user.linkedChildren ?? []
  if (children.length < 2) {
    return null
  }

  const selected = user.selectedStudent
  const label = selected?.displayName ?? "Select a child"
  const detail = selected
    ? [selected.classLabel, selected.sectionLabel].filter(Boolean).join(" · ") || "Linked student"
  : "Choose a profile"

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />}
          >
            <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <IconUsers className="size-4" />
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{label}</span>
              <span className="truncate text-xs text-muted-foreground">{detail}</span>
            </div>
            <IconSelector className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64" side={isMobile ? "bottom" : "right"} align="start" sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">Switch child</DropdownMenuLabel>
              {children.map((child) => (
                <DropdownMenuItem
                  key={child.studentId}
                  className="flex flex-col items-start gap-0.5 p-2"
                  disabled={child.studentId === selected?.studentId}
                  onClick={() => void selectChild(child.studentId)}
                >
                  <span className="font-medium">{child.displayName}</span>
                  <span className="text-xs text-muted-foreground">
                    {[child.classLabel, child.sectionLabel].filter(Boolean).join(" · ") || "Student"}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}