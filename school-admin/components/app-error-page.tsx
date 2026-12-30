"use client"

import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const ERROR_ILLUSTRATION = "/illustrations/error.svg"

export function AppErrorPage({
  title,
  description,
  onRetry,
  retryLabel = "Try again",
  homeHref,
  homeLabel = "Back to dashboard",
  layout = "fullscreen",
  className,
  footer,
}: {
  title: string
  description: string
  onRetry?: () => void
  retryLabel?: string
  homeHref?: string
  homeLabel?: string
  layout?: "fullscreen" | "content"
  className?: string
  footer?: ReactNode
}) {
  const body = (
    <>
      <Image src={ERROR_ILLUSTRATION} alt="" width={320} height={205} priority className="max-w-[min(320px,90vw)]" />
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground max-w-md text-sm leading-relaxed">{description}</p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {onRetry ? (
          <Button type="button" onClick={onRetry}>
            {retryLabel}
          </Button>
        ) : null}
        {homeHref ? (
          <Button type="button" variant="outline" nativeButton={false} render={<Link href={homeHref} />}>
            {homeLabel}
          </Button>
        ) : null}
      </div>
      {footer}
    </>
  )

  if (layout === "content") {
    return (
      <div
        className={cn(
          "mx-auto flex w-full min-h-[min(70vh,36rem)] max-w-lg flex-col items-center justify-center gap-4 py-8 text-center",
          className,
        )}
      >
        {body}
      </div>
    )
  }

  return (
    <main
      className={cn(
        "mx-auto flex min-h-svh max-w-lg flex-col items-center justify-center gap-4 p-6 text-center",
        className,
      )}
    >
      {body}
    </main>
  )
}