"use client"

import type { ComponentProps } from "react"

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { cn } from "cn"
import { getPaginationRange } from "@/lib/pagination-range"

type DirectoryPaginationProps = {
  page: number
  totalPages: number
  total: number
  loading?: boolean
  onPageChange: (page: number) => void
  className?: string
}

type PageLinkProps = Pick<ComponentProps<typeof PaginationLink>, "className" | "children" | "isActive">

function pageLinkProps(
  inactive: boolean,
  onActivate: () => void,
  extra?: PageLinkProps,
): ComponentProps<typeof PaginationLink> {
  return {
    href: "#",
    role: "button",
    tabIndex: inactive ? -1 : 0,
    "aria-disabled": inactive ? true : undefined,
    className: cn(inactive && "pointer-events-none opacity-50", extra?.className),
    isActive: extra?.isActive,
    onClick: (event) => {
      event.preventDefault()
      if (!inactive) {
        onActivate()
      }
    },
    children: extra?.children,
  }
}

export function DirectoryPagination({
  page,
  totalPages,
  total,
  loading = false,
  onPageChange,
  className,
}: DirectoryPaginationProps) {
  if (total <= 0) {
    return null
  }

  const pages = Math.max(1, totalPages)
  const items = getPaginationRange(page, pages)
  const prevInactive = page <= 1 || loading
  const nextInactive = page >= pages || loading

  return (
    <Pagination className={cn("pt-4", className)}>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious {...pageLinkProps(prevInactive, () => onPageChange(page - 1))} />
        </PaginationItem>
        {items.map((item, index) => (
          <PaginationItem key={item === "ellipsis" ? `ellipsis-${index}` : item}>
            {item === "ellipsis" ? (
              <PaginationEllipsis />
            ) : (
              <PaginationLink
                {...pageLinkProps(loading, () => onPageChange(item), {
                  isActive: item === page,
                  children: item,
                })}
              />
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext {...pageLinkProps(nextInactive, () => onPageChange(Math.min(pages, page + 1)))} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}