import Image from "next/image"

import { Button } from "@/components/ui/button"
import { cn } from "cn"

const DEFAULT_ILLUSTRATION = "/illustrations/audience_large_v1.svg"

export function PortalEmptyState({
  title,
  description,
  illustrationSrc = DEFAULT_ILLUSTRATION,
  illustrationWidth = 200,
  illustrationHeight = 140,
  className,
  actionLabel,
  onAction,
}: {
  title: string
  description: string
  illustrationSrc?: string
  illustrationWidth?: number
  illustrationHeight?: number
  className?: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center",
        className,
      )}
    >
      <div
        className="flex shrink-0 items-center justify-center opacity-80"
        style={{ width: illustrationWidth, height: illustrationHeight }}
      >
        <Image
          alt=""
          src={illustrationSrc}
          width={illustrationWidth}
          height={illustrationHeight}
          className="max-h-full max-w-full object-contain"
        />
      </div>
      <p className="text-base font-medium">{title}</p>
      <p className="text-muted-foreground max-w-md text-sm">{description}</p>
      {actionLabel && onAction ? (
        <Button type="button" variant="outline" size="sm" className="mt-1" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}