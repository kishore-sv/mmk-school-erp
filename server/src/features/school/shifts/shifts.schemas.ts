import { z } from "zod"

import { zodTime12hInput, zodTime12hInputOptional } from "../../../lib/zod-time-12h"

const shiftFields = {
  name: z.string().trim().min(2).max(120),
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "Use letters, numbers, hyphens, or underscores."),
  startTime: zodTime12hInput("start time"),
  endTime: zodTime12hInput("end time"),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
}

export const shiftCreateSchema = z
  .object(shiftFields)
  .superRefine((body, ctx) => {
    if (body.startTime >= body.endTime) {
      ctx.addIssue({ code: "custom", message: "End time must be after start time.", path: ["endTime"] })
    }
  })

export const shiftUpdateSchema = z
  .object({
    name: shiftFields.name.optional(),
    code: shiftFields.code.optional(),
    startTime: zodTime12hInputOptional(),
    endTime: zodTime12hInputOptional(),
    description: shiftFields.description,
    status: shiftFields.status,
    sortOrder: shiftFields.sortOrder,
  })
  .superRefine((body, ctx) => {
    if (body.startTime && body.endTime && body.startTime >= body.endTime) {
      ctx.addIssue({ code: "custom", message: "End time must be after start time.", path: ["endTime"] })
    }
  })

export type ShiftCreate = z.infer<typeof shiftCreateSchema>
export type ShiftUpdate = z.infer<typeof shiftUpdateSchema>