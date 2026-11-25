import type { ApiFailure } from "@/lib/api"

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  code: "Code",
  startDate: "Start date",
  endDate: "End date",
  admissionStartDate: "Admission start",
  admissionEndDate: "Admission end",
  passPercentage: "Pass percentage",
  minPercentage: "Minimum percentage",
  maxPercentage: "Maximum percentage",
  startTime: "Start time",
  endTime: "End time",
  title: "Title",
  description: "Description",
  email: "Email",
  phone: "Phone",
  adminPassword: "Password",
  adminPasswordConfirm: "Confirm password",
}

function labelForPath(path: string) {
  const key = path.split(".").pop() ?? path
  return FIELD_LABELS[key] ?? key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase())
}

function humanizeZodMessage(message: string, path: string): string {
  const trimmed = message.trim()
  if (/must match pattern/i.test(trimmed) || /^Invalid string:/i.test(trimmed)) {
    if (path.includes("Date") || path.includes("date") || /\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return "Choose a date using the calendar."
    }
    if (path.includes("Time") || path.includes("time")) {
      return "Enter a time with AM or PM (for example 9:00 AM)."
    }
    if (path.includes("code") || path.includes("Code")) {
      return "Use letters, numbers, hyphens, or underscores."
    }
    return "Enter a valid value."
  }
  if (/^Invalid url/i.test(trimmed)) {
    return "Enter a valid URL."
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
      .map((entry) => {
        const pathKey = entry.path.split(".").pop() ?? entry.path
        const message = humanizeZodMessage(entry.message, pathKey)
        const label = labelForPath(entry.path)
        if (message.toLowerCase().startsWith(label.toLowerCase())) {
          return message
        }
        return `${label} — ${message}`
      })
      .join(" ")
  }
  const summary = failure.message?.trim()
  if (summary && summary !== "Check the submitted fields.") {
    return summary
  }
  return summary || "Check the form and try again."
}