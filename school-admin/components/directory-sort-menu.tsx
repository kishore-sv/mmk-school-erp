"use client"

import { useState } from "react"
import { IconChevronDown } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type DirectorySortKey = string

export type DirectorySortOption = {
  value: DirectorySortKey
  label: string
  description: string
}

export function splitDirectorySort(value: DirectorySortKey): { sort: string; direction: "asc" | "desc" } {
  const [sort, dir] = value.split(":")
  return { sort: sort || "name", direction: dir === "desc" ? "desc" : "asc" }
}

export function directorySortLabel(options: DirectorySortOption[], value: DirectorySortKey): string {
  return options.find((o) => o.value === value)?.label ?? "Sort by"
}

export const STUDENT_DIRECTORY_SORT_OPTIONS: DirectorySortOption[] = [
  { value: "roll:asc", label: "Roll number", description: "Low to high (01, 02, 03…)" },
  { value: "roll:desc", label: "Roll number", description: "High to low" },
  { value: "name:asc", label: "Name", description: "A to Z" },
  { value: "name:desc", label: "Name", description: "Z to A" },
  { value: "created:desc", label: "Date added", description: "Newest first" },
  { value: "created:asc", label: "Date added", description: "Oldest first" },
]

export const PARENT_DIRECTORY_SORT_OPTIONS: DirectorySortOption[] = [
  { value: "name:asc", label: "Name", description: "A to Z" },
  { value: "name:desc", label: "Name", description: "Z to A" },
  { value: "parentNumber:asc", label: "Parent ID", description: "Low to high" },
  { value: "parentNumber:desc", label: "Parent ID", description: "High to low" },
  { value: "created:desc", label: "Date added", description: "Newest first" },
  { value: "created:asc", label: "Date added", description: "Oldest first" },
]

export const TEACHER_DIRECTORY_SORT_OPTIONS: DirectorySortOption[] = [
  { value: "name:asc", label: "Name", description: "A to Z" },
  { value: "name:desc", label: "Name", description: "Z to A" },
  { value: "employeeId:asc", label: "Employee ID", description: "Low to high" },
  { value: "employeeId:desc", label: "Employee ID", description: "High to low" },
  { value: "created:desc", label: "Date added", description: "Newest first" },
  { value: "created:asc", label: "Date added", description: "Oldest first" },
]

export function DirectorySortMenu({
  value,
  onChange,
  options,
}: {
  value: DirectorySortKey
  onChange: (value: DirectorySortKey) => void
  options: DirectorySortOption[]
}) {
  const [open, setOpen] = useState(false)
  const active = options.find((o) => o.value === value)

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button type="button" variant="outline" size="sm" className="gap-1.5 font-normal" aria-label="Sort directory" />
        }
      >
        <span className="text-muted-foreground">Sort by</span>
        <span className="font-medium text-foreground">{active?.label ?? "—"}</span>
        <IconChevronDown className="size-4 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-2">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-1.5">Sort by</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={value}
            onValueChange={(next) => {
              onChange(next as DirectorySortKey)
              setOpen(false)
            }}
          >
            {options.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value} className="items-start py-2.5 pl-2">
                <span className="flex flex-col gap-0.5 pr-4">
                  <span className="font-medium leading-tight">{option.label}</span>
                  <span className="text-xs leading-snug text-muted-foreground">{option.description}</span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}