"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { IconChevronRight, IconLogout, IconKey, IconUser } from "@tabler/icons-react"

import { useAuthorization } from "@/components/authorization-provider"
import { useFeatureEntitlements } from "@/components/feature-entitlements-provider"
import {
  filterNavSectionItems,
  isAdmissionNavVisible,
  shouldShowNavSection,
} from "@/lib/feature-entitlements"
import { api } from "@/lib/api"
import {
  navigationSection,
  sidebarNavGroups,
  type NavSection,
} from "@/lib/navigation"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { matchesNavSearch, SidebarSearch, useNavSearch } from "@/components/sidebar-search"
import { SidebarNavSkeleton, SidebarProfileSkeleton } from "@/components/sidebar-skeleton"

type SessionUser = {
  name: string
  email: string
  schoolName: string
  schoolLogoUrl: string | null
}

function sectionMatchesSearch(section: NavSection, query: string): boolean {
  if (!query.trim()) {
    return true
  }
  if (matchesNavSearch(section.title, query)) {
    return true
  }
  return section.items.some((item) => matchesNavSearch(item.title, query))
}

function SidebarNavSection({
  section,
  pathname,
  searchQuery,
}: {
  section: NavSection
  pathname: string
  searchQuery: string
}) {
  const routeOpen = pathname === section.href || pathname.startsWith(`${section.href}/`)
  const [open, setOpen] = useState(routeOpen)
  const Icon = section.icon

  const items = useMemo(() => {
    if (!searchQuery.trim() || matchesNavSearch(section.title, searchQuery)) {
      return section.items
    }
    return section.items.filter((item) => matchesNavSearch(item.title, searchQuery))
  }, [searchQuery, section.items, section.title])

  useEffect(() => {
    if (routeOpen) {
      setOpen(true)
    }
  }, [routeOpen])

  useEffect(() => {
    if (searchQuery.trim() && sectionMatchesSearch(section, searchQuery)) {
      setOpen(true)
    }
  }, [searchQuery, section])

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="group/collapsible">
      <SidebarMenuItem>
        <CollapsibleTrigger render={<SidebarMenuButton tooltip={section.title} isActive={routeOpen} />}>
          <Icon />
          <span>{section.title}</span>
          <IconChevronRight className="ml-auto transition-transform group-data-[open]/collapsible:rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {items.map((item) => (
              <SidebarMenuSubItem key={item.href}>
                <SidebarMenuSubButton isActive={pathname === item.href} render={<Link href={item.href} />}>
                  <span>{item.title}</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) {
    return "SA"
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase()
}

export function AppSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { query: searchQuery } = useNavSearch()
  const { user, ready: authReady, canRead } = useAuthorization()
  const { features, ready: featuresReady } = useFeatureEntitlements()
  const admissionVisibility = isAdmissionNavVisible(features)
  const navReady = authReady && featuresReady
  const logoUrl = user?.schoolLogoUrl ?? null

  async function signOut() {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined)
    router.push("/login")
    router.refresh()
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        {!authReady ? <SidebarProfileSkeleton /> : (
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/dashboard" />}>
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="" className="size-8 rounded-md border object-contain" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/logo/mmk-wordmark.svg" alt="MMK School ERP" className="h-6 w-auto max-w-[7rem] object-contain" />
              )}
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{user?.schoolName ?? "School Admin"}</span>
                <span className="truncate text-xs text-muted-foreground">School Admin</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        )}
      </SidebarHeader>
      <SidebarContent>
        <SidebarSearch placeholder="Search modules…" />
        {!navReady ? <SidebarNavSkeleton /> : sidebarNavGroups.map((group) => {
          const entitlementOptions = { ready: featuresReady }
          const sections = group.sectionHrefs
            .map((href) => navigationSection(href))
            .filter((section): section is NavSection => Boolean(section))
            .flatMap((section) => {
              if (section.href === "/admission-management" && !admissionVisibility.any) {
                return []
              }
              const items = filterNavSectionItems(section, features, canRead, entitlementOptions)
              return shouldShowNavSection(section, items, features, canRead, entitlementOptions)
                ? [{ ...section, items }]
                : []
            })
            .filter((section) => sectionMatchesSearch(section, searchQuery))
          if (sections.length === 0) {
            return null
          }
          return (
            <SidebarGroup key={group.label ?? group.sectionHrefs.join("-")}>
              {group.label ? <SidebarGroupLabel>{group.label}</SidebarGroupLabel> : null}
              <SidebarGroupContent>
                <SidebarMenu>
                  {sections.map((section) => {
                    const active = pathname === section.href || pathname.startsWith(`${section.href}/`)
                    const Icon = section.icon
                    if (section.items.length === 0) {
                      return (
                        <SidebarMenuItem key={section.href}>
                          <SidebarMenuButton
                            isActive={active}
                            tooltip={section.title}
                            render={<Link href={section.href} />}
                          >
                            <Icon />
                            <span>{section.title}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      )
                    }
                    return (
                      <SidebarNavSection
                        key={section.href}
                        section={section}
                        pathname={pathname}
                        searchQuery={searchQuery}
                      />
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
      </SidebarContent>
      <SidebarFooter className="border-t">
        {!authReady ? <SidebarProfileSkeleton /> : (
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton size="lg" className="aria-expanded:bg-muted">
                    <Avatar className="size-8 rounded-lg after:rounded-lg">
                      {logoUrl ? <AvatarImage src={logoUrl} alt="" className="object-contain" /> : null}
                      <AvatarFallback className="rounded-lg text-xs">
                        {initials(user?.name ?? user?.schoolName ?? "School Admin")}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">{user?.name ?? "Administrator"}</span>
                      <span className="truncate text-xs text-muted-foreground">{user?.email ?? ""}</span>
                    </div>
                  </SidebarMenuButton>
                }
              />
              <DropdownMenuContent side="top" className="w-56">
                {canRead("/school-setup/profile") ? (
                  <DropdownMenuItem render={<Link href="/school-setup/profile" />}>
                    <IconUser />
                    Profile
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem render={<Link href="/account/password" />}>
                  <IconKey />
                  Change password
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void signOut()}>
                  <IconLogout />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
        )}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
