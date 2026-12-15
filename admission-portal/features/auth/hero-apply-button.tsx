"use client"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { useStartApplication } from "./use-start-application"

export function HeroApplyButton({ label }: { label: string }) {
  const startApplication = useStartApplication()
  return (
    <button
      type="button"
      onClick={startApplication}
      className={cn(
        buttonVariants({ variant: "outline" }),
        "h-11 rounded-sm border-white/40 bg-white/10 px-6 text-sm font-semibold tracking-wide text-white uppercase backdrop-blur-sm hover:bg-white/20 hover:text-white",
      )}
    >
      {label}
    </button>
  )
}