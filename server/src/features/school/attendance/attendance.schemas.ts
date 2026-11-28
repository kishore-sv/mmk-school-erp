import { z } from "zod"

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")

export const attendanceRecordStatusSchema = z.enum([
  "present",
  "absent",
  "late",
  "half_day",
  "leave",
  "excused",
])

export const attendanceDayContextQuerySchema = z.object({
  academicYearId: z.string().uuid(),
  date: isoDate,
})

export const studentRegisterQuerySchema = z.object({
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  date: isoDate,
})

export const teacherRegisterQuerySchema = z.object({
  academicYearId: z.string().uuid(),
  date: isoDate,
})

const attendanceRecordInputSchema = z.object({
  enrollmentId: z.string().uuid().optional(),
  staffProfileId: z.string().uuid().optional(),
  status: attendanceRecordStatusSchema,
  note: z.string().trim().max(500).optional(),
})

export const saveStudentRegisterSchema = z.object({
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  date: isoDate,
  note: z.string().trim().max(500).optional(),
  records: z.array(
    attendanceRecordInputSchema.extend({
      enrollmentId: z.string().uuid(),
    }),
  ),
})

export const saveTeacherRegisterSchema = z.object({
  academicYearId: z.string().uuid(),
  date: isoDate,
  note: z.string().trim().max(500).optional(),
  records: z.array(
    attendanceRecordInputSchema.extend({
      staffProfileId: z.string().uuid(),
    }),
  ),
})

export const submitRegisterSchema = z.object({
  academicYearId: z.string().uuid(),
  date: isoDate,
  sectionId: z.string().uuid().optional(),
})

export type AttendanceRecordStatus = z.infer<typeof attendanceRecordStatusSchema>
export type SaveStudentRegister = z.infer<typeof saveStudentRegisterSchema>
export type SaveTeacherRegister = z.infer<typeof saveTeacherRegisterSchema>