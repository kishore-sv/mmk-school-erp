"use client"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import type { CSSProperties } from "react"
import { IconLogout, IconSelector } from "@tabler/icons-react"
import { cn } from "cn"

export function NavUser({
  user,
  initialsOverride,
  fallbackStyle,
  onLogout,
}: {
  user: {
    name: string
    email: string
    avatar: string
  }
  initialsOverride?: string
  fallbackStyle?: CSSProperties
  onLogout?: () => void
}) {
  const { isMobile } = useSidebar()
  const initials =
    initialsOverride ??
    user.name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase()

  const fallbackClassName = cn(
    fallbackStyle && "border-0 bg-transparent font-semibold text-white",
  )

  function UserAvatar() {
    return (
      <Avatar>
        <AvatarImage src={user.avatar} alt={user.name} />
        <AvatarFallback className={fallbackClassName} style={fallbackStyle}>
          {initials || "MM"}
        </AvatarFallback>
      </Avatar>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />
            }
          >
            <UserAvatar />
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-xs">{user.email}</span>
            </div>
            <IconSelector className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-fit"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <UserAvatar />
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs">{user.email}</span>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {onLogout ? (
                <DropdownMenuItem onClick={onLogout}>
                  <IconLogout className="size-4" />
                  Sign out
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem disabled>Sign out unavailable</DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}