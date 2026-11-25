type ApiFailure = Error & {
  details?: Array<{ path: string; message: string }>
}

function humanizeZodMessage(message: string): string {
  const trimmed = message.trim()
  if (/must match pattern/i.test(trimmed) || /^Invalid string:/i.test(trimmed)) {
    if (/\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return "Choose a valid date."
    }
    return "Enter a valid value."
  }
  if (/^Invalid email/i.test(trimmed)) {
    return "Enter a valid email address."
  }
  return trimmed.replace(/^Invalid (string|input):\s*/i, "")
}

export function formatApiFailureDescription(failure: ApiFailure): string | undefined {
  const details = failure.details?.filter((entry) => entry.message?.trim())
  if (details && details.length > 0) {
    return details
      .slice(0, 3)
      .map((entry) => humanizeZodMessage(entry.message))
      .join(" ")
  }
  const summary = failure.message?.trim()
  if (summary && summary !== "Check the submitted fields.") {
    return summary
  }
  return summary || "Check the form and try again."
}