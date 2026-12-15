"use client"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type ChatListCategoryFilter = "all" | "group" | "direct"

const chipOrder: ChatListCategoryFilter[] = ["all", "group", "direct"]

function chipLabel(filter: ChatListCategoryFilter, role: "parent" | "teacher"): string {
  if (filter === "all") {
    return "All"
  }
  if (filter === "group") {
    return "Group"
  }
  return role === "teacher" ? "Parents" : "Teacher"
}

export function matchesChatListCategory(
  conversationType: "PRIVATE" | "CLASS_GROUP" | null,
  filter: ChatListCategoryFilter,
): boolean {
  if (filter === "all") {
    return true
  }
  if (filter === "group") {
    return conversationType === "CLASS_GROUP"
  }
  return conversationType === "PRIVATE"
}

type ChatListCategoryChipsProps = {
  role: "parent" | "teacher"
  value: ChatListCategoryFilter
  onChange: (value: ChatListCategoryFilter) => void
  unreadCounts?: Partial<Record<ChatListCategoryFilter, number>>
}

export function ChatListCategoryChips({ role, value, onChange, unreadCounts }: ChatListCategoryChipsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {chipOrder.map((filter) => {
        const active = value === filter
        const unread = unreadCounts?.[filter] ?? 0
        return (
          <button
            key={filter}
            type="button"
            onClick={() => onChange(filter)}
            aria-pressed={active}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-muted/40",
            )}
          >
            {chipLabel(filter, role)}
            {unread > 0 ? (
              <Badge
                variant={active ? "secondary" : "default"}
                className={cn(
                  "h-4 min-w-4 justify-center px-1 text-[10px]",
                  !active && "bg-[#25d366] text-white hover:bg-[#25d366]",
                )}
              >
                {unread > 99 ? "99+" : unread}
              </Badge>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}