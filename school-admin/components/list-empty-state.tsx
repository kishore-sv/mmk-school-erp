import Image from "next/image"

import { cn } from "cn"

const DEFAULT_ILLUSTRATION = "/illustrations/list_empty_dark.svg"

export function ListEmptyState({
  title,
  description,
  illustrationSrc = DEFAULT_ILLUSTRATION,
  size = "sm",
  className,
}: {
  title: string
  description?: string
  illustrationSrc?: string
  size?: "sm" | "md"
  className?: string
}) {
  const isRaster = illustrationSrc.endsWith(".png") || illustrationSrc.endsWith(".webp") || illustrationSrc.endsWith(".jpg")
  const rasterClass = size === "md" ? "max-w-[140px]" : "max-w-[88px]"
  const vectorClass = size === "md" ? "max-w-[140px]" : "max-w-[96px]"

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 py-6 text-center",
        size === "md" && "py-14",
        className,
      )}
    >
      {isRaster ? (
        <Image
          src={illustrationSrc}
          alt=""
          width={160}
          height={140}
          className={cn("h-auto w-full object-contain opacity-95", rasterClass)}
        />
      ) : (
        <Image
          src={illustrationSrc}
          alt=""
          width={120}
          height={80}
          className={cn("h-auto w-full object-contain opacity-90", vectorClass)}
        />
      )}
      <p className="text-sm font-medium">{title}</p>
      {description ? <p className="text-muted-foreground max-w-sm text-xs">{description}</p> : null}
    </div>
  )
}