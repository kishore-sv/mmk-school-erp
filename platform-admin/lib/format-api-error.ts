import type { ApiFailure } from "@/lib/api"

const CODE_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: "Check the highlighted fields and try again.",
  DUPLICATE: "A record with these details already exists.",
  UNAUTHENTICATED: "Your session expired. Sign in again to continue.",
  NOT_FOUND: "That item could not be found. It may have been removed.",
  INTERNAL_ERROR:
    "Something went wrong on our side. Try again in a moment, or contact support if it keeps happening.",
}

const FIELD_LABELS: Record<string, string> = {
  name: "School name",
  schoolCode: "School code",
  website: "Website",
  email: "School email",
  phone: "School phone",
  schoolType: "School type",
  board: "Board or affiliation",
  country: "Country",
  state: "State",
  city: "City",
  postalCode: "Postal code",
  addressLine1: "Address line 1",
  addressLine2: "Address line 2",
  billingModel: "Billing model",
  perStudentRate: "Per-student rate",
  billingFrequency: "Billing frequency",
  subscriptionStart: "Subscription start",
  subscriptionEnd: "Subscription end",
  studentLimit: "Agreed student limit",
  commercialNotes: "Commercial notes",
  description: "School description",
  adminName: "Administrator full name",
  adminEmail: "Administrator email",
  adminPhone: "Administrator phone",
  adminPassword: "Initial password",
  adminPasswordConfirm: "Confirm password",
}

function labelForPath(path: string) {
  return FIELD_LABELS[path] ?? path.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase())
}

function humanizeZodMessage(message: string, path: string): string {
  const trimmed = message.trim()
  if (/must match pattern/i.test(trimmed) || /^Invalid string:/i.test(trimmed)) {
    if (path === "subscriptionStart" || path === "subscriptionEnd" || /\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return "Choose a date using the calendar."
    }
    if (path === "perStudentRate") {
      return "Enter a number with up to two decimal places (for example 150 or 99.50)."
    }
    if (path === "schoolCode") {
      return "Use 2–32 letters, numbers, or hyphens only."
    }
    if (path === "website") {
      return "Enter a valid website URL, or leave the field empty."
    }
    if (path === "email" || path === "adminEmail") {
      return "Enter a valid email address."
    }
    if (path === "adminPassword" || path === "adminPasswordConfirm") {
      return "Check the password requirements."
    }
    return "Enter a valid value."
  }
  if (/^Too small:/i.test(trimmed) || /^String must contain at least/i.test(trimmed)) {
    return trimmed.replace(/^Too small: expected string to have >=\d+ character[s]*/i, "Enter a longer value.")
  }
  if (/^Invalid url/i.test(trimmed)) {
    return "Enter a valid website URL, or leave the field empty."
  }
  if (/^Invalid email/i.test(trimmed)) {
    return "Enter a valid email address."
  }
  return trimmed.replace(/^Invalid (string|input):\s*/i, "")
}

function isGenericMessage(message: string | undefined): boolean {
  const m = message?.trim() ?? ""
  return !m || m === "Check the submitted fields." || m === "The request could not be completed."
}

function messageFromCode(code: string | undefined, status: number): string {
  if (code && CODE_MESSAGES[code]) {
    return CODE_MESSAGES[code]
  }
  if (status === 401) {
    return CODE_MESSAGES.UNAUTHENTICATED
  }
  if (status === 404) {
    return CODE_MESSAGES.NOT_FOUND
  }
  if (status >= 500) {
    return CODE_MESSAGES.INTERNAL_ERROR
  }
  return "Check the form and try again."
}

/** User-facing toast description from an API validation or business error. */
export function formatApiFailureDescription(caught: unknown): string {
  const failure = caught as ApiFailure
  const status = typeof failure.status === "number" ? failure.status : 0

  const details = failure.details?.filter((entry) => entry.message?.trim())
  if (details && details.length > 0) {
    return details
      .slice(0, 3)
      .map((entry) => {
        const message = humanizeZodMessage(entry.message, entry.path)
        const label = labelForPath(entry.path)
        if (message === label || message.toLowerCase().startsWith(label.toLowerCase())) {
          return message
        }
        return `${label}: ${message}`
      })
      .join(" ")
  }

  const summary = failure.message?.trim()
  if (summary && !isGenericMessage(summary)) {
    return summary
  }

  if (failure.code || status) {
    return messageFromCode(failure.code, status)
  }

  if (caught instanceof Error && caught.message?.trim() && caught.message !== "Error") {
    return caught.message.trim()
  }

  return "Check the form and try again."
}