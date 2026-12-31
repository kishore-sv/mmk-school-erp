import { z } from "zod"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")

export const attendanceExportFormatSchema = z.enum(["pdf", "xlsx", "csv"])

export const studentAttendanceReportTypeSchema = z.enum([
  "daily",
  "date_range",
  "monthly_summary",
  "student_wise",
  "class_wise",
])

export const teacherAttendanceReportTypeSchema = z.enum([
  "daily",
  "date_range",
  "monthly_summary",
  "teacher_wise",
])

export const studentAttendanceExportRequestSchema = z
  .object({
    reportType: studentAttendanceReportTypeSchema,
    format: attendanceExportFormatSchema,
    academicYearId: z.string().uuid(),
    gradeId: z.string().uuid().optional(),
    sectionId: z.string().uuid().optional(),
    enrollmentId: z.string().uuid().optional(),
    fromDate: isoDate,
    toDate: isoDate,
  })
  .superRefine((value, ctx) => {
    if (value.fromDate > value.toDate) {
      ctx.addIssue({ code: "custom", message: "Start date must be on or before end date.", path: ["toDate"] })
    }
    if (value.reportType === "daily" && value.fromDate !== value.toDate) {
      ctx.addIssue({
        code: "custom",
        message: "Daily reports use a single date. Set the end date the same as the start date.",
        path: ["toDate"],
      })
    }
  })

export const teacherAttendanceExportRequestSchema = z
  .object({
    reportType: teacherAttendanceReportTypeSchema,
    format: attendanceExportFormatSchema,
    academicYearId: z.string().uuid(),
    staffProfileId: z.string().uuid().optional(),
    departmentId: z.string().uuid().optional(),
    fromDate: isoDate,
    toDate: isoDate,
  })
  .superRefine((value, ctx) => {
    if (value.fromDate > value.toDate) {
      ctx.addIssue({ code: "custom", message: "Start date must be on or before end date.", path: ["toDate"] })
    }
    if (value.reportType === "daily" && value.fromDate !== value.toDate) {
      ctx.addIssue({
        code: "custom",
        message: "Daily reports use a single date. Set the end date the same as the start date.",
        path: ["toDate"],
      })
    }
  })

export type StudentAttendanceExportRequest = z.infer<typeof studentAttendanceExportRequestSchema>
export type TeacherAttendanceExportRequest = z.infer<typeof teacherAttendanceExportRequestSchema>
export type AttendanceExportFormat = z.infer<typeof attendanceExportFormatSchema>