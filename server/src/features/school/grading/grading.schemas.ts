import { z } from "zod"

const percentage = z.coerce
  .number()
  .min(0)
  .max(100)
  .refine((n) => Math.round(n * 100) === n * 100, "Use at most two decimal places.")

export const gradingSettingsUpdateSchema = z.object({
  passPercentage: percentage,
})

const bandFields = {
  label: z.string().trim().min(1).max(16),
  minPercentage: percentage,
  maxPercentage: percentage,
  displayOrder: z.number().int().min(0).max(9999).optional(),
  description: z.string().trim().max(500).optional(),
}

function refineBandRange(
  body: { minPercentage?: number; maxPercentage?: number },
  ctx: z.RefinementCtx,
) {
  if (
    body.minPercentage !== undefined &&
    body.maxPercentage !== undefined &&
    body.minPercentage > body.maxPercentage
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Minimum cannot exceed maximum.",
      path: ["minPercentage"],
    })
  }
}

export const gradingBandCreateSchema = z.object(bandFields).superRefine((body, ctx) => {
  if (body.minPercentage > body.maxPercentage) {
    ctx.addIssue({
      code: "custom",
      message: "Minimum cannot exceed maximum.",
      path: ["minPercentage"],
    })
  }
})

export const gradingBandUpdateSchema = z
  .object({
    label: bandFields.label.optional(),
    minPercentage: bandFields.minPercentage.optional(),
    maxPercentage: bandFields.maxPercentage.optional(),
    displayOrder: bandFields.displayOrder,
    description: bandFields.description,
  })
  .superRefine(refineBandRange)

export type GradingSettingsUpdate = z.infer<typeof gradingSettingsUpdateSchema>
export type GradingBandCreate = z.infer<typeof gradingBandCreateSchema>
export type GradingBandUpdate = z.infer<typeof gradingBandUpdateSchema>