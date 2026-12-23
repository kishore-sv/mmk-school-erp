import { z } from "zod"

export const helpFeedbackSchema = z.object({
  helpful: z.boolean(),
  comment: z.string().trim().max(1000).optional().or(z.literal("")),
})