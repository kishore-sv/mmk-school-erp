"use client"

import { IconCheck } from "@tabler/icons-react"

import { cn } from "@/lib/utils"

export function Checkbox({
  checked,
  onCheckedChange,
  className,
  id,
}: {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  className?: string
  id?: string
}) {
  return (
    <button
      id={id}
      type="button"
      role="checkbox"
      aria-checked={checked === true}
      data-state={checked ? "checked" : "unchecked"}
      className={cn(
        "border-input focus-visible:ring-ring/50 inline-flex size-4 shrink-0 items-center justify-center rounded border shadow-xs transition outline-none focus-visible:ring-2",
        checked ? "bg-primary text-primary-foreground border-primary" : "bg-background",
        className,
      )}
      onClick={() => onCheckedChange?.(!checked)}
    >
      {checked ? <IconCheck className="size-3" stroke={3} /> : null}
    </button>
  )
}