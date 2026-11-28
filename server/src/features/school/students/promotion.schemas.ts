import { z } from "zod"

const uuid = z.string().uuid()

export const promotionBatchCreateSchema = z.object({
  sourceAcademicYearId: uuid,
  destinationAcademicYearId: uuid,
})

export const promotionStudentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  sourceGradeId: uuid.optional(),
  sourceSectionId: uuid.optional(),
  decision: z.enum(["pending", "promoted", "retained", "completed", "leaving_school"]).optional(),
  destinationGradeId: uuid.optional(),
  destinationSectionId: uuid.optional(),
  itemStatus: z.enum(["pending", "ready", "completed", "skipped"]).optional(),
  sort: z
    .enum([
      "name",
      "source_grade",
      "source_section",
      "roll_number",
      "decision",
      "destination_grade",
      "destination_section",
    ])
    .default("name"),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
})

export const promotionItemPatchSchema = z.object({
  decision: z.enum(["pending", "promoted", "retained", "completed", "leaving_school"]).optional(),
  destinationGradeId: uuid.nullable().optional(),
  destinationSectionId: uuid.nullable().optional(),
  destinationRollNumber: z.string().trim().min(1).max(32).nullable().optional(),
  reason: z.string().trim().max(500).nullable().optional(),
  clear: z.boolean().optional(),
})

export const promotionBulkPatchSchema = z.object({
  studentIds: z.array(uuid).min(1).max(100),
  decision: z.enum(["pending", "promoted", "retained", "completed", "leaving_school"]).optional(),
  destinationGradeId: uuid.nullable().optional(),
  destinationSectionId: uuid.nullable().optional(),
  clear: z.boolean().optional(),
})

export const promotionSuggestSectionsSchema = z.object({
  gradeId: uuid.optional(),
})

export const promotionHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
})

export const promotionSectionPrepareSchema = z.object({
  sourceGradeId: uuid,
  sourceSectionId: uuid,
  destinationGradeId: uuid.optional(),
  destinationSectionId: uuid,
})

export const promotionSectionScopeSchema = z.object({
  sourceGradeId: uuid,
  sourceSectionId: uuid,
})

export const promotionExecuteSchema = z.object({
  section: promotionSectionScopeSchema.optional(),
})

export const promotionPreviewQuerySchema = z.object({
  sourceGradeId: uuid.optional(),
  sourceSectionId: uuid.optional(),
})

export type PromotionHistoryQuery = z.infer<typeof promotionHistoryQuerySchema>
export type PromotionBatchCreate = z.infer<typeof promotionBatchCreateSchema>
export type PromotionStudentsQuery = z.infer<typeof promotionStudentsQuerySchema>
export type PromotionItemPatch = z.infer<typeof promotionItemPatchSchema>
export type PromotionBulkPatch = z.infer<typeof promotionBulkPatchSchema>
export type PromotionSectionPrepare = z.infer<typeof promotionSectionPrepareSchema>
export type PromotionSectionScope = z.infer<typeof promotionSectionScopeSchema>
export type PromotionExecute = z.infer<typeof promotionExecuteSchema>
export type PromotionPreviewQuery = z.infer<typeof promotionPreviewQuerySchema>