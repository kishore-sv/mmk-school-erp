import type { ApiFailure } from "@/lib/api"
import { isNetworkErrorMessage } from "@/lib/network-errors"

export type PortalErrorCopy = {
  title: string
  description: string
  connectivity: boolean
}

function apiStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("status" in error)) {
    return undefined
  }
  const status = (error as ApiFailure).status
  return typeof status === "number" ? status : undefined
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message.trim()
  }
  if (typeof error === "string") {
    return error.trim()
  }
  return ""
}

export function describePortalError(error: unknown): PortalErrorCopy {
  const message = errorMessage(error)
  const status = apiStatus(error)
  const connectivity =
    status === 502 ||
    status === 503 ||
    status === 504 ||
    status === 0 ||
    isNetworkErrorMessage(message) ||
    (!message && !status)

  if (connectivity) {
    return {
      title: "Can't reach the school server",
      description:
        "The connection was interrupted or the server isn't responding. Check your network, make sure services are running, then try again.",
      connectivity: true,
    }
  }

  return {
    title: "Something went wrong",
    description: message || "This page could not be displayed. Try again in a moment.",
    connectivity: false,
  }
}