import Image from "next/image"
import Link from "next/link"
import { siteConfig } from "@/lib/site"
import { cn } from "@/lib/utils"

export function MmkWordmark({
  className,
  priority = false,
}: {
  className?: string
  priority?: boolean
}) {
  return (
    <Image
      src={siteConfig.logo.wordmark}
      alt=""
      width={383}
      height={129}
      priority={priority}
      className={cn("h-7 w-auto max-w-[140px] sm:h-8 sm:max-w-none", className)}
      style={{ height: "1.75rem", width: "auto" }}
      aria-hidden
    />
  )
}

/** Logo mark only - use inside Fumadocs nav title (nav already wraps the title in a link). */
export function MmkBlogLogoMark({
  className,
  priority = false,
}: {
  className?: string
  priority?: boolean
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <MmkWordmark priority={priority} />
      <span className="border-l border-border pl-2.5 text-xs font-semibold tracking-wide text-muted-foreground">
        Blog
      </span>
    </span>
  )
}

export function MmkBlogLogo({
  className,
  href = "/",
  priority = false,
  linked = true,
}: {
  className?: string
  href?: string
  priority?: boolean
  /** Set false when the parent already renders a link (e.g. Fumadocs HomeLayout nav). */
  linked?: boolean
}) {
  const mark = <MmkBlogLogoMark className={className} priority={priority} />

  if (!linked) {
    return mark
  }

  return (
    <Link
      aria-label={`${siteConfig.name} home`}
      className={cn("inline-flex items-center gap-2.5", className)}
      href={href}
    >
      {mark}
    </Link>
  )
}