import { z } from "zod"

import { zodTime12hInput } from "../../../lib/zod-time-12h"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format.")
const uuid = z.string().uuid("Choose a valid record.")

export const suspensionReasonSchema = z.enum([
  "teacher_unavailable",
  "classroom_unavailable",
  "school_event",
  "examination",
  "administrative",
  "other",
])

export const suspensionScopeSchema = z.enum([
  "occurrence",
  "section_period",
  "teacher_period",
  "room_period",
  "school_period",
])

export const timetableOptionsQuerySchema = z.object({
  academicYearId: uuid.optional(),
})

export const effectiveQuerySchema = z.object({
  academicYearId: uuid,
  from: isoDate,
  to: isoDate,
  sectionId: uuid.optional(),
  teacherId: uuid.optional(),
  gradeId: uuid.optional(),
  subjectId: uuid.optional(),
  roomId: uuid.optional(),
  periodId: uuid.optional(),
  status: z.enum(["scheduled", "suspended"]).optional(),
  q: z.string().trim().max(120).optional(),
  includeNonWorking: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
})

const bellFields = {
  academicYearId: uuid,
  schoolStartTime: zodTime12hInput("school start time"),
  teachingDurationMinutes: z.number().int().min(5).max(180),
  shortBreakMinutes: z.number().int().min(0).max(90),
  lunchMinutes: z.number().int().min(0).max(120),
  teachingPeriodCount: z.number().int().min(1).max(12),
  lunchAfterPeriod: z.number().int().min(1).max(12),
  shortBreakAfterPeriods: z.array(z.number().int().min(1).max(12)).max(8),
}

export const bellPreviewSchema = z
  .object(bellFields)
  .superRefine((body, ctx) => {
    if (body.lunchAfterPeriod > body.teachingPeriodCount) {
      ctx.addIssue({
        code: "custom",
        message: "Lunch must come after a teaching period that exists.",
        path: ["lunchAfterPeriod"],
      })
    }
    if (body.shortBreakAfterPeriods.includes(body.lunchAfterPeriod) && body.lunchMinutes > 0) {
      ctx.addIssue({
        code: "custom",
        message: "A period cannot have both lunch and a short break.",
        path: ["shortBreakAfterPeriods"],
      })
    }
  })

export const bellApplySchema = bellPreviewSchema.and(z.object({ confirm: z.boolean().optional() }))

export const periodCreateSchema = z.object({
  academicYearId: uuid,
  label: z.string().trim().min(1).max(80),
  startTime: zodTime12hInput("start time"),
  endTime: zodTime12hInput("end time"),
  periodType: z.enum(["teaching", "short_break", "lunch"]),
})

export const periodUpdateSchema = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  startTime: zodTime12hInput("start time").optional(),
  endTime: zodTime12hInput("end time").optional(),
  periodType: z.enum(["teaching", "short_break", "lunch"]).optional(),
  confirm: z.boolean().optional(),
})

export const periodReorderSchema = z.object({
  academicYearId: uuid,
  periodIds: z.array(uuid).min(1).max(40),
})

export const periodDateSuspensionSchema = z.object({
  occurrenceDate: isoDate,
  scope: z.enum(["section_period", "school_period"]),
  sectionId: uuid.optional(),
  reason: suspensionReasonSchema,
  description: z.string().trim().max(500).optional(),
  confirm: z.boolean().optional(),
})

export const periodRestoreDateSchema = z.object({
  occurrenceDate: isoDate,
  sectionId: uuid.optional(),
})

export const roomCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "Use letters, numbers, hyphens, or underscores."),
  capacity: z.number().int().min(1).max(500).optional(),
  roomType: z.string().trim().max(80).optional(),
})

export const roomUpdateSchema = roomCreateSchema.partial()

export const entryWriteSchema = z
  .object({
    academicYearId: uuid,
    sectionId: uuid,
    subjectId: uuid,
    teacherId: uuid,
    roomId: uuid,
    periodId: uuid,
    schedule: z.enum(["weekly", "date"]),
    dayOfWeek: z.number().int().min(0).max(6).optional(),
    date: isoDate.optional(),
    effectiveFrom: isoDate.optional(),
    effectiveUntil: isoDate.optional(),
    notes: z.string().trim().max(1000).optional(),
    revision: z.number().int().min(1).optional(),
  })
  .superRefine((body, ctx) => {
    if (body.schedule === "weekly" && body.dayOfWeek === undefined) {
      ctx.addIssue({ code: "custom", message: "Choose the weekday for this weekly class.", path: ["dayOfWeek"] })
    }
    if (body.schedule === "date" && !body.date) {
      ctx.addIssue({ code: "custom", message: "Choose the date for this class.", path: ["date"] })
    }
    if (body.effectiveFrom && body.effectiveUntil && body.effectiveFrom > body.effectiveUntil) {
      ctx.addIssue({ code: "custom", message: "The end date must be on or after the start date.", path: ["effectiveUntil"] })
    }
  })

const changeScopeSchema = z.enum(["occurrence", "future", "series"])

export const entryUpdateSchema = entryWriteSchema
  .and(
    z.object({
      revision: z.number().int().min(1),
      changeScope: changeScopeSchema.optional(),
      occurrenceDate: isoDate.optional(),
      fromPeriodId: uuid.optional(),
    }),
  )
  .superRefine((body, ctx) => {
    if (body.changeScope && body.changeScope !== "series" && body.schedule === "weekly") {
      if (!body.occurrenceDate) {
        ctx.addIssue({ code: "custom", message: "Choose which date you are editing.", path: ["occurrenceDate"] })
      }
      if (!body.fromPeriodId) {
        ctx.addIssue({ code: "custom", message: "Choose which period this class is in.", path: ["fromPeriodId"] })
      }
    }
  })

export const holidayImpactQuerySchema = z
  .object({
    from: isoDate,
    to: isoDate,
  })
  .refine((body) => body.from <= body.to, { message: "The end date must be on or after the start date.", path: ["to"] })

export const moveSchema = z.object({
  scope: z.enum(["occurrence", "future", "series"]),
  occurrenceDate: isoDate,
  fromPeriodId: uuid,
  targetDate: isoDate,
  targetPeriodId: uuid,
  revision: z.number().int().min(1),
})

export const suspendEntrySchema = z.object({
  occurrenceDate: isoDate,
  fromPeriodId: uuid,
  scope: suspensionScopeSchema,
  reason: suspensionReasonSchema,
  description: z.string().trim().max(500).optional(),
  confirm: z.boolean().optional(),
  sectionId: uuid.optional(),
  teacherId: uuid.optional(),
  roomId: uuid.optional(),
})

export const restoreEntrySchema = z.object({
  occurrenceDate: isoDate,
  fromPeriodId: uuid,
  revision: z.number().int().min(1),
})

export const archiveEntrySchema = z.object({
  revision: z.number().int().min(1),
})

export type BellPreviewInput = z.infer<typeof bellPreviewSchema>
export type EntryWriteInput = z.infer<typeof entryWriteSchema>
export type MoveInput = z.infer<typeof moveSchema>
export type SuspendEntryInput = z.infer<typeof suspendEntrySchema>
