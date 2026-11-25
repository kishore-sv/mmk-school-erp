import { z } from "zod"

const daySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  isWorking: z.boolean(),
})

export const workingDaysUpdateSchema = z.object({
  days: z.array(daySchema).length(7),
})

export type WorkingDaysUpdate = z.infer<typeof workingDaysUpdateSchema>