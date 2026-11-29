"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { IconChevronRight } from "@tabler/icons-react"

import { matchesNavSearch, useNavSearch } from "@/components/sidebar-search"

function NavCollapsibleItem({
  item,
  searchQuery,
}: {
  item: {
    title: string
    url: string
    icon?: React.ReactNode
    isActive?: boolean
    items?: { title: string; url: string }[]
  }
  searchQuery: string
}) {
  const routeOpen = Boolean(item.isActive)
  const [open, setOpen] = useState(routeOpen)

  const subItems = useMemo(() => {
    const list = item.items ?? []
    if (!searchQuery.trim() || matchesNavSearch(item.title, searchQuery)) {
      return list
    }
    return list.filter((sub) => matchesNavSearch(sub.title, searchQuery))
  }, [item.items, item.title, searchQuery])

  useEffect(() => {
    if (routeOpen) {
      setOpen(true)
    }
  }, [routeOpen])

  useEffect(() => {
    if (searchQuery.trim() && (matchesNavSearch(item.title, searchQuery) || subItems.length > 0)) {
      setOpen(true)
    }
  }, [item.title, searchQuery, subItems.length])

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="group/collapsible"
      render={<SidebarMenuItem />}
    >
      <CollapsibleTrigger render={<SidebarMenuButton tooltip={item.title} />}>
        {item.icon}
        <span>{item.title}</span>
        <IconChevronRight className="ml-auto transition-transform duration-200 group-data-open/collapsible:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {subItems.map((subItem) => (
            <SidebarMenuSubItem key={subItem.title}>
              <SidebarMenuSubButton render={<a href={subItem.url} />}>
                <span>{subItem.title}</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function NavMain({
  items,
  groupLabel = "Menu",
}: {
  items: {
    title: string
    url: string
    icon?: React.ReactNode
    isActive?: boolean
    items?: {
      title: string
      url: string
    }[]
  }[]
  groupLabel?: string
}) {
  const { query: searchQuery } = useNavSearch()
  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (!searchQuery.trim()) {
          return true
        }
        if (matchesNavSearch(item.title, searchQuery)) {
          return true
        }
        return item.items?.some((sub) => matchesNavSearch(sub.title, searchQuery)) ?? false
      }),
    [items, searchQuery],
  )

  if (filtered.length === 0) {
    return null
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{groupLabel}</SidebarGroupLabel>
      <SidebarMenu>
        {filtered.map((item) =>
          item.items && item.items.length > 0 ? (
            <NavCollapsibleItem key={item.title} item={item} searchQuery={searchQuery} />
          ) : (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton tooltip={item.title} isActive={item.isActive} render={<Link href={item.url} />}>
                {item.icon}
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ),
        )}
      </SidebarMenu>
    </SidebarGroup>
  )
}
