import { SidebarGroup, SidebarMenu, SidebarMenuItem } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"

// Fixed widths so server and client render the same markup.
const ROW_WIDTHS = ["w-24", "w-32", "w-28", "w-36", "w-24", "w-32", "w-28", "w-20"]

/** Stands in for the nav links until we know which ones this user can see. */
export function SidebarNavSkeleton() {
  return (
    <SidebarGroup aria-busy="true" aria-label="Loading navigation">
      <SidebarMenu>
        {ROW_WIDTHS.map((width, index) => (
          <SidebarMenuItem key={index} className="flex h-8 items-center gap-2 px-2">
            <Skeleton className="size-4 shrink-0" />
            <Skeleton className={`h-4 group-data-[collapsible=icon]:hidden ${width}`} />
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}

export function SidebarProfileSkeleton() {
  return (
    <div className="flex h-12 items-center gap-2 p-2 group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:p-0">
      <Skeleton className="size-8 shrink-0 rounded-lg" />
      <div className="grid flex-1 gap-1.5 group-data-[collapsible=icon]:hidden">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  )
}
