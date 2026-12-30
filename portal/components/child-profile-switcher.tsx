"use client"

import { IconSelector } from "@tabler/icons-react"

import type { LinkedChild } from "@/components/portal-session-provider"
import { usePortalSession } from "@/components/portal-session-provider"
import { SidebarProfileSkeleton } from "@/components/sidebar-skeleton"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"

function childInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "ST"
  )
}

function ChildAvatar({ child, className }: { child: LinkedChild; className?: string }) {
  return (
    <Avatar className={className ?? "size-8 rounded-lg"}>
      <AvatarImage src={child.photoUrl ?? undefined} alt={child.displayName} />
      <AvatarFallback className="rounded-lg text-xs">{childInitials(child.displayName)}</AvatarFallback>
    </Avatar>
  )
}

function childDetail(child: LinkedChild) {
  return [child.classLabel, child.sectionLabel].filter(Boolean).join(" · ") || "Linked student"
}

function SelectedChildRow({ child, showSelector }: { child: LinkedChild; showSelector: boolean }) {
  return (
    <>
      <ChildAvatar child={child} />
      <div className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{child.displayName}</span>
        <span className="truncate text-xs text-muted-foreground">{childDetail(child)}</span>
      </div>
      {showSelector ? <IconSelector className="ml-auto size-4" /> : null}
    </>
  )
}

export function ChildProfileSwitcher() {
  const { user, ready, selectChild } = usePortalSession()
  const { isMobile } = useSidebar()

  if (!ready) {
    return <SidebarProfileSkeleton />
  }

  if (!user || user.role !== "parent") {
    return null
  }

  const children = user.linkedChildren ?? []
  if (children.length === 0) {
    return null
  }

  const selected = user.selectedStudent ?? children[0]!

  if (children.length === 1) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" className="pointer-events-none">
            <SelectedChildRow child={selected} showSelector={false} />
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />}>
            <SelectedChildRow child={selected} showSelector />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64" side={isMobile ? "bottom" : "right"} align="start" sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">Switch child</DropdownMenuLabel>
              {children.map((child) => (
                <DropdownMenuItem
                  key={child.studentId}
                  className="gap-2 p-2"
                  disabled={child.studentId === selected.studentId}
                  onClick={() => void selectChild(child.studentId)}
                >
                  <ChildAvatar child={child} className="size-8 shrink-0 rounded-lg" />
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                    <span className="truncate font-medium">{child.displayName}</span>
                    <span className="truncate text-xs text-muted-foreground">{childDetail(child)}</span>
                  </div>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}