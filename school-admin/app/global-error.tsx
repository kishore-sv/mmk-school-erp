"use client"

import { useEffect } from "react"

import { AppErrorPage } from "@/components/app-error-page"
import { describeAppError } from "@/lib/describe-app-error"
import { retryAfterAppError } from "@/lib/retry-after-app-error"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const copy = describeAppError(error)

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html lang="en">
      <body>
        <AppErrorPage
          title={copy.title}
          description={copy.description}
          homeHref="/dashboard"
          onRetry={() => retryAfterAppError(reset, copy.connectivity)}
        />
      </body>
    </html>
  )
}