"use client"

import { IconChevronRight } from "@tabler/icons-react"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { useStartApplication } from "./use-start-application"

export function ApplyOnlineButton({
  label,
  className,
  showIcon,
}: {
  label: string
  className?: string
  showIcon?: boolean
}) {
  const startApplication = useStartApplication()
  return (
    <button
      type="button"
      className={cn(buttonVariants(), className)}
      onClick={startApplication}
    >
      {label}
      {showIcon ? <IconChevronRight className="size-4" aria-hidden /> : null}
    </button>
  )
}