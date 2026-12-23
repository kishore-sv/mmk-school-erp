import { z } from "zod"

const uuid = z.string().uuid()
const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}

export const structureScopeQuerySchema = z.object({
  academicYearId: uuid,
  gradeId: uuid,
  sectionId: uuid,
})

export const structureEntryCreateSchema = z.object({
  academicYearId: uuid,
  gradeId: uuid,
  sectionId: uuid,
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().max(40).optional(),
  displayOrder: z.number().int().min(0).optional(),
  description: z.string().trim().max(2000).optional(),
  category: z.string().trim().max(80).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
})

export const structureEntryUpdateSchema = structureEntryCreateSchema
  .omit({ academicYearId: true, gradeId: true, sectionId: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "No changes were provided." })

const componentSchema = z.object({
  name: z.string().trim().min(1).max(80),
  maxMarks: z.number().int().min(0),
  displayOrder: z.number().int().min(0).optional(),
})

export const structureEntrySubjectUpsertSchema = z.object({
  subjects: z
    .array(
      z.object({
        subjectId: uuid,
        maxMarks: z.number().int().min(1),
        passingMarks: z.number().int().min(0).optional(),
        includeInFinal: z.boolean().optional(),
        instructions: z.string().trim().max(2000).optional(),
        components: z.array(componentSchema).optional(),
      }),
    )
    .min(0),
})

export const structureCopySchema = z.object({
  sourceAcademicYearId: uuid,
  sourceGradeId: uuid,
  sourceSectionId: uuid,
  destinations: z
    .array(
      z.object({
        academicYearId: uuid,
        gradeId: uuid,
        sectionId: uuid,
      }),
    )
    .min(1),
  conflictMode: z.enum(["skip", "replace", "cancel"]).default("skip"),
})

export const examinationListQuerySchema = z
  .object({
    academicYearId: uuid.optional(),
    gradeId: uuid.optional(),
    sectionId: uuid.optional(),
    structureEntryId: uuid.optional(),
    status: z
      .enum([
        "draft",
        "scheduled",
        "ongoing",
        "marks_entry_open",
        "marks_entry_closed",
        "under_review",
        "approved",
        "published",
        "completed",
        "archived",
      ])
      .optional(),
    q: z.string().trim().max(80).optional(),
    ...pagination,
  })
  .refine((value) => !value.sectionId || (value.academicYearId && value.gradeId), {
    message: "Academic year and class are required when filtering by section.",
  })

export const examinationCreateSchema = z.object({
  academicYearId: uuid,
  gradeId: uuid,
  sectionId: uuid,
  structureEntryId: uuid,
  examStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  examEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  description: z.string().trim().max(4000).optional(),
  marksEntryOpensAt: z.string().datetime({ offset: true }).optional(),
  marksEntryClosesAt: z.string().datetime({ offset: true }).optional(),
})

export const examinationUpdateSchema = examinationCreateSchema
  .omit({ academicYearId: true, gradeId: true, sectionId: true, structureEntryId: true })
  .partial()
  .extend({
    marksEntryOpensAt: z.string().datetime({ offset: true }).nullish(),
    marksEntryClosesAt: z.string().datetime({ offset: true }).nullish(),
    status: z
      .enum([
        "draft",
        "scheduled",
        "ongoing",
        "marks_entry_open",
        "marks_entry_closed",
        "under_review",
        "approved",
        "published",
        "completed",
        "archived",
      ])
      .optional(),
  })

export const examinationSubjectScheduleSchema = z.object({
  subjects: z.array(
    z.object({
      subjectId: uuid,
      examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      examStartTime: z.string().trim().max(32).optional(),
      examEndTime: z.string().trim().max(32).optional(),
      roomName: z.string().trim().max(120).optional(),
      scheduleInstructions: z.string().trim().max(2000).optional(),
    }),
  ),
})

export const marksWindowSchema = z.object({
  marksEntryOpensAt: z.string().datetime({ offset: true }),
  marksEntryClosesAt: z.string().datetime({ offset: true }),
})

const resultLineSchema = z.object({
  studentEnrollmentId: uuid,
  status: z.enum(["present", "absent", "exempt"]),
  marksObtained: z.number().min(0).nullable().optional(),
  componentMarks: z.record(z.string(), z.number().min(0)).optional(),
})

export const marksDraftSaveSchema = z.object({
  results: z.array(resultLineSchema).min(1),
})

export const marksSubmissionActionSchema = z.object({
  reason: z.string().trim().max(2000).optional(),
})

export const adminMarksCorrectionSchema = z.object({
  studentEnrollmentId: uuid,
  marksObtained: z.number().min(0).nullable().optional(),
  status: z.enum(["present", "absent", "exempt"]),
  reason: z.string().trim().min(3).max(2000),
})

export const publicationPreviewQuerySchema = z.object({
  examinationId: uuid,
})

export const reportCardQuerySchema = z.object({
  academicYearId: uuid,
  examinationId: uuid,
  sectionId: uuid,
  studentEnrollmentId: uuid.optional(),
  page: pagination.page,
  pageSize: pagination.pageSize,
  q: z.string().trim().max(80).optional(),
})

export const reportCardSettingsSchema = z.object({
  showLogo: z.boolean().optional(),
  showAddress: z.boolean().optional(),
  showClassTeacherRemarks: z.boolean().optional(),
  showPrincipalRemarks: z.boolean().optional(),
  showGrade: z.boolean().optional(),
  showPercentage: z.boolean().optional(),
  showRank: z.boolean().optional(),
})

export const timetableDraftSaveSchema = z.object({
  generalInstructions: z.string().trim().max(4000).optional(),
  subjects: z.array(
    z.object({
      subjectId: uuid,
      examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      examStartTime: z.string().trim().max(32).optional(),
      examEndTime: z.string().trim().max(32).optional(),
      roomName: z.string().trim().max(120).optional(),
      scheduleInstructions: z.string().trim().max(2000).optional(),
    }),
  ),
})

export const examinationIdQuerySchema = z.object({
  examinationId: uuid,
})

export const hallTicketPreviewQuerySchema = z.object({
  examinationId: uuid,
  studentEnrollmentId: uuid,
})

export const hallTicketGenerateSchema = z.object({
  studentEnrollmentIds: z.array(uuid).min(1).optional(),
})

export const examinationDocumentPdfSettingsSchema = z.object({
  showLogo: z.boolean().optional(),
  showStudentPhoto: z.boolean().optional(),
  showAddress: z.boolean().optional(),
  showContactDetails: z.boolean().optional(),
  showSignatureArea: z.boolean().optional(),
  showSealArea: z.boolean().optional(),
  showSubjectCode: z.boolean().optional(),
  showExaminationInstructions: z.boolean().optional(),
  hallTicketInstructions: z
    .array(z.string().trim().min(1).max(500))
    .max(30)
    .nullable()
    .optional(),
})

export type StructureEntryCreate = z.infer<typeof structureEntryCreateSchema>
export type StructureEntryUpdate = z.infer<typeof structureEntryUpdateSchema>
export type StructureEntrySubjectUpsert = z.infer<typeof structureEntrySubjectUpsertSchema>
export type StructureCopyBody = z.infer<typeof structureCopySchema>
export type ExaminationCreate = z.infer<typeof examinationCreateSchema>
export type ExaminationUpdate = z.infer<typeof examinationUpdateSchema>
export type ExaminationSubjectSchedule = z.infer<typeof examinationSubjectScheduleSchema>
export type MarksWindowBody = z.infer<typeof marksWindowSchema>
export type MarksDraftSave = z.infer<typeof marksDraftSaveSchema>
export type AdminMarksCorrection = z.infer<typeof adminMarksCorrectionSchema>
export type ReportCardSettingsUpdate = z.infer<typeof reportCardSettingsSchema>
export type ExaminationListQuery = z.infer<typeof examinationListQuerySchema>
export type TimetableDraftSave = z.infer<typeof timetableDraftSaveSchema>
export type ExaminationDocumentPdfSettingsUpdate = z.infer<typeof examinationDocumentPdfSettingsSchema>
export type HallTicketGenerate = z.infer<typeof hallTicketGenerateSchema>