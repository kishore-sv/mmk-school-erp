"use client"

import { IconCheck } from "@tabler/icons-react"

import { cn } from "@/lib/utils"

export function Checkbox({
  checked,
  onCheckedChange,
  className,
  id,
  "aria-label": ariaLabel,
}: {
  checked?: boolean | "indeterminate"
  onCheckedChange?: (checked: boolean | "indeterminate") => void
  className?: string
  id?: string
  "aria-label"?: string
}) {
  const isChecked = checked === true
  const isIndeterminate = checked === "indeterminate"

  return (
    <button
      id={id}
      type="button"
      role="checkbox"
      aria-checked={isIndeterminate ? "mixed" : isChecked}
      aria-label={ariaLabel}
      data-state={isChecked ? "checked" : isIndeterminate ? "indeterminate" : "unchecked"}
      className={cn(
        "border-input focus-visible:ring-ring/50 inline-flex size-4 shrink-0 items-center justify-center rounded border shadow-xs transition outline-none focus-visible:ring-2",
        isChecked || isIndeterminate ? "bg-primary text-primary-foreground border-primary" : "bg-background",
        className,
      )}
      onClick={() => onCheckedChange?.(!(isChecked || isIndeterminate))}
    >
      {isChecked ? <IconCheck className="size-3" stroke={3} /> : null}
      {isIndeterminate ? <span className="bg-primary-foreground h-0.5 w-2 rounded-full" /> : null}
    </button>
  )
}