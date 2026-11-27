import { z } from "zod"

import { zodTime12hInput, zodTime12hInputOptional } from "../../../lib/zod-time-12h"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format.")

const entryBase = {
  kind: z.enum(["holiday", "event"]),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional(),
  startDate: isoDate,
  endDate: isoDate,
  allDay: z.boolean().optional(),
  startTime: zodTime12hInputOptional(),
  endTime: zodTime12hInputOptional(),
  timetableResolution: z.enum(["acknowledge"]).optional(),
}

export const calendarEntryCreateSchema = z
  .object(entryBase)
  .superRefine((body, ctx) => {
    if (body.startDate > body.endDate) {
      ctx.addIssue({ code: "custom", message: "End date must be on or after start date.", path: ["endDate"] })
    }
    if (!body.allDay && body.startTime && body.endTime && body.startTime >= body.endTime) {
      ctx.addIssue({ code: "custom", message: "End time must be after start time.", path: ["endTime"] })
    }
  })

export const calendarEntryUpdateSchema = z
  .object({
    ...entryBase,
    kind: entryBase.kind.optional(),
    title: entryBase.title.optional(),
    startDate: entryBase.startDate.optional(),
    endDate: entryBase.endDate.optional(),
  })
  .refine(
    (body) => !body.startDate || !body.endDate || body.startDate <= body.endDate,
    { message: "End date must be on or after start date.", path: ["endDate"] },
  )

export const calendarSettingsSchema = z.object({
  useDefaultIndianHolidays: z.boolean(),
  timetableResolution: z.enum(["acknowledge"]).optional(),
})

export const calendarDefaultOverrideSchema = z.object({
  defaultKey: z.string().trim().min(2).max(64),
  calendarYear: z.number().int().min(2000).max(2100),
  hidden: z.boolean().optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  overrideDate: isoDate.optional(),
  timetableResolution: z.enum(["acknowledge"]).optional(),
})

export const calendarMonthQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
})

export type CalendarEntryCreate = z.infer<typeof calendarEntryCreateSchema>
export type CalendarEntryUpdate = z.infer<typeof calendarEntryUpdateSchema>
export type CalendarSettingsUpdate = z.infer<typeof calendarSettingsSchema>
export type CalendarDefaultOverride = z.infer<typeof calendarDefaultOverrideSchema>