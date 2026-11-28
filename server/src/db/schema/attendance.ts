import { sql } from "drizzle-orm"
import {
  date,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import {
  academicYears,
  schoolAdminAccounts,
  schools,
  sections,
  studentEnrollments,
} from "./platform"
import { staffProfiles } from "./people-management"

export const attendanceSessionKind = pgEnum("attendance_session_kind", ["student_section", "teacher"])

export const attendanceSessionStatus = pgEnum("attendance_session_status", ["draft", "submitted"])

export const attendanceRecordStatus = pgEnum("attendance_record_status", [
  "present",
  "absent",
  "late",
  "half_day",
  "leave",
  "excused",
])

export const attendanceSessions = pgTable(
  "attendance_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    sessionKind: attendanceSessionKind("session_kind").notNull(),
    sectionId: uuid("section_id").references(() => sections.id, { onDelete: "restrict" }),
    attendanceDate: date("attendance_date").notNull(),
    status: attendanceSessionStatus("status").notNull().default("draft"),
    note: text("note"),
    createdByAdminId: uuid("created_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    submittedByAdminId: uuid("submitted_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("attendance_sessions_student_section_key")
      .on(table.schoolId, table.academicYearId, table.attendanceDate, table.sectionId)
      .where(sql`${table.sessionKind} = 'student_section'`),
    uniqueIndex("attendance_sessions_teacher_day_key")
      .on(table.schoolId, table.academicYearId, table.attendanceDate)
      .where(sql`${table.sessionKind} = 'teacher'`),
    index("attendance_sessions_list_idx").on(
      table.schoolId,
      table.academicYearId,
      table.attendanceDate,
      table.sessionKind,
    ),
  ],
)

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: "cascade" }),
    studentEnrollmentId: uuid("student_enrollment_id").references(() => studentEnrollments.id, {
      onDelete: "cascade",
    }),
    staffProfileId: uuid("staff_profile_id").references(() => staffProfiles.id, { onDelete: "cascade" }),
    status: attendanceRecordStatus("status").notNull().default("present"),
    note: text("note"),
    markedByAdminId: uuid("marked_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    markedAt: timestamp("marked_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("attendance_records_session_enrollment_key").on(table.sessionId, table.studentEnrollmentId),
    uniqueIndex("attendance_records_session_staff_key").on(table.sessionId, table.staffProfileId),
    index("attendance_records_session_idx").on(table.sessionId),
  ],
)