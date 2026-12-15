import Image from "next/image"

import { cn } from "@/lib/utils"

const DEFAULT_ILLUSTRATION = "/illustrations/empty_state_generic_404_dark.svg"

export function AdmissionEmptyState({
  title,
  description,
  illustrationSrc = DEFAULT_ILLUSTRATION,
  className,
  children,
}: {
  title: string
  description: string
  illustrationSrc?: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center gap-4 rounded-xl border border-dashed bg-card px-6 py-12 text-center shadow-sm",
        className,
      )}
    >
      <Image alt="" height={140} src={illustrationSrc} width={200} className="max-w-[200px] opacity-90" />
      <div className="space-y-2">
        <p className="text-lg font-semibold tracking-tight">{title}</p>
        <p className="text-muted-foreground mx-auto max-w-md text-sm leading-relaxed">{description}</p>
      </div>
      {children}
    </div>
  )
}