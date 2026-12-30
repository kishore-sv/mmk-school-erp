"use client"

import { useEffect } from "react"

import { PortalErrorPage } from "@/components/portal-error-page"
import { describePortalError } from "@/lib/describe-portal-error"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const copy = describePortalError(error)

  useEffect(() => {
    console.error(error)
  }, [error])

  const retry = () => {
    if (copy.connectivity && typeof window !== "undefined") {
      window.location.reload()
      return
    }
    reset()
  }

  return (
    <html lang="en">
      <body>
        <PortalErrorPage title={copy.title} description={copy.description} onRetry={retry} homeHref="/" />
      </body>
    </html>
  )
}