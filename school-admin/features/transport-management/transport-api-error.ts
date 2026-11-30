import { formatApiFailureDescription } from "@/lib/format-api-error"

export function formatTransportApiError(caught: unknown): string {
  return formatApiFailureDescription(caught)
}