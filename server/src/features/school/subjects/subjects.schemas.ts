import { z } from "zod"

const code = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "Use letters, numbers, hyphens, or underscores.")

const subjectFields = {
  name: z.string().trim().min(1).max(120),
  code,
  description: z.string().trim().max(2000).optional(),
  category: z
    .enum([
      "language_1",
      "language_2",
      "language_3",
      "mathematics",
      "science",
      "social_science",
      "computer_studies",
      "arts",
      "physical_education",
      "other",
    ])
    .optional(),
  classification: z.enum(["theory", "practical", "both"]).optional(),
  maxMarks: z.number().int().min(1).max(10000).optional(),
  passingMarks: z.number().int().min(0).max(10000).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
}

function refineMarks(
  body: { maxMarks?: number; passingMarks?: number },
  ctx: z.RefinementCtx,
) {
  if (
    body.maxMarks !== undefined &&
    body.passingMarks !== undefined &&
    body.passingMarks > body.maxMarks
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Passing marks cannot exceed maximum marks.",
      path: ["passingMarks"],
    })
  }
}

export const subjectCreateSchema = z.object(subjectFields).superRefine(refineMarks)

export const subjectUpdateSchema = z
  .object({
    name: subjectFields.name.optional(),
    code: subjectFields.code.optional(),
    description: subjectFields.description,
    category: subjectFields.category,
    classification: subjectFields.classification,
    maxMarks: subjectFields.maxMarks,
    passingMarks: subjectFields.passingMarks,
    status: subjectFields.status,
  })
  .superRefine(refineMarks)

export type SubjectCreate = z.infer<typeof subjectCreateSchema>
export type SubjectUpdate = z.infer<typeof subjectUpdateSchema>