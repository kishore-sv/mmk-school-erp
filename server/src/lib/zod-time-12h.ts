import { z } from "zod"

import { formatTime12h, isValidTime12hInput, parseTime12hTo24 } from "./time-12h"

const STORAGE_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const time12Message = "Use 12-hour time with AM or PM (example: 9:00 AM)."

/** Required 12-hour input → stored as 24h `HH:MM`. */
export function zodTime12hInput(field = "time") {
  return z
    .string()
    .trim()
    .min(1, `The ${field} is required.`)
    .superRefine((value, ctx) => {
      if (!isValidTime12hInput(value)) {
        ctx.addIssue({ code: "custom", message: time12Message })
      }
    })
    .transform((value) => parseTime12hTo24(value)!)
}

/** Optional 12-hour input → stored as 24h `HH:MM` or omitted. */
export function zodTime12hInputOptional() {
  return z
    .string()
    .trim()
    .optional()
    .superRefine((value, ctx) => {
      if (value === undefined || value.length === 0) {
        return
      }
      if (!isValidTime12hInput(value)) {
        ctx.addIssue({ code: "custom", message: time12Message })
      }
    })
    .transform((value) => {
      if (value === undefined || value.length === 0) {
        return undefined
      }
      return parseTime12hTo24(value)!
    })
}

export function formatTime12hForApi(hhmm24: string | null): string | null {
  if (!hhmm24) {
    return null
  }
  if (!STORAGE_RE.test(hhmm24)) {
    return formatTime12h(parseTime12hTo24(hhmm24) ?? hhmm24)
  }
  return formatTime12h(hhmm24)
}