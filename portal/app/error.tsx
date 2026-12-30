"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

import { PortalErrorPage } from "@/components/portal-error-page"
import { describePortalError } from "@/lib/describe-portal-error"
import { homeForRole } from "@/lib/navigation"

function homeFromPathname(pathname: string): string | undefined {
  const role = pathname.split("/").filter(Boolean)[0]
  if (role === "teacher" || role === "student" || role === "parent") {
    return homeForRole(role)
  }
  return "/"
}

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const pathname = usePathname()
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
    <PortalErrorPage
      title={copy.title}
      description={copy.description}
      onRetry={retry}
      homeHref={homeFromPathname(pathname)}
    />
  )
}