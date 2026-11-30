import { z } from "zod"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format.")

export const portalCalendarMonthSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
})

export const portalTimetableWeekSchema = z.object({
  from: isoDate.optional(),
})

export const portalAttendanceMonthSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
})

export const portalClassTeacherRegisterQuerySchema = z.object({
  sectionId: z.string().uuid(),
  date: isoDate,
})

export const portalClassTeacherSubmitSchema = z.object({
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  date: isoDate,
})

export const portalTransportRoutesListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  q: z.string().trim().max(100).optional(),
  scheduleType: z
    .enum(["morning_pickup", "afternoon_drop", "both", "morning_only", "afternoon_only"])
    .optional(),
})

export const portalExamReportCardQuerySchema = z.object({
  examinationId: z.string().uuid(),
})

export const portalMarksSubmissionParamsSchema = z.object({
  submissionId: z.string().uuid(),
})

const marksResultLineSchema = z.object({
  studentEnrollmentId: z.string().uuid(),
  status: z.enum(["present", "absent", "exempt"]),
  marksObtained: z.number().min(0).nullable().optional(),
})

export const portalMarksDraftSaveSchema = z.object({
  results: z.array(marksResultLineSchema).min(1),
})