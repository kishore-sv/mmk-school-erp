import { sql } from "drizzle-orm"
import {
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import { staffProfiles } from "./people-management"
import {
  academicYears,
  schoolAdminAccounts,
  schools,
  sections,
  subjects,
} from "./platform"

export const timetablePeriodType = pgEnum("timetable_period_type", ["teaching", "short_break", "lunch"])

export const timetablePeriodStatus = pgEnum("timetable_period_status", ["active", "suspended", "archived"])

export const timetableRoomStatus = pgEnum("timetable_room_status", ["active", "archived"])

export const timetableEntryStatus = pgEnum("timetable_entry_status", ["active", "archived"])

export const timetableOverrideKind = pgEnum("timetable_override_kind", ["suspend", "relocate"])

export const timetableSuspensionReason = pgEnum("timetable_suspension_reason", [
  "teacher_unavailable",
  "classroom_unavailable",
  "school_event",
  "examination",
  "administrative",
  "other",
])

export const timetableSuspensionScope = pgEnum("timetable_suspension_scope", [
  "occurrence",
  "section_period",
  "teacher_period",
  "room_period",
  "school_period",
])

export const schoolRooms = pgTable(
  "school_rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    capacity: integer("capacity"),
    roomType: text("room_type"),
    status: timetableRoomStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("school_rooms_school_code_key").on(table.schoolId, table.code),
    index("school_rooms_school_status_idx").on(table.schoolId, table.status),
  ],
)

export const timetableBellSettings = pgTable(
  "timetable_bell_settings",
  {
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    schoolStartTime: text("school_start_time").notNull(),
    teachingDurationMinutes: integer("teaching_duration_minutes").notNull(),
    shortBreakMinutes: integer("short_break_minutes").notNull(),
    lunchMinutes: integer("lunch_minutes").notNull(),
    teachingPeriodCount: integer("teaching_period_count").notNull(),
    lunchAfterPeriod: integer("lunch_after_period").notNull(),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("timetable_bell_settings_school_year_key").on(table.schoolId, table.academicYearId),
  ],
)

export const timetableBellBreaks = pgTable(
  "timetable_bell_breaks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    afterTeachingPeriod: integer("after_teaching_period").notNull(),
  },
  (table) => [
    uniqueIndex("timetable_bell_breaks_year_period_key").on(
      table.schoolId,
      table.academicYearId,
      table.afterTeachingPeriod,
    ),
  ],
)

export const timetablePeriods = pgTable(
  "timetable_periods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    periodNumber: integer("period_number"),
    label: text("label").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    periodType: timetablePeriodType("period_type").notNull().default("teaching"),
    status: timetablePeriodStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("timetable_periods_year_idx").on(table.schoolId, table.academicYearId, table.sortOrder),
    uniqueIndex("timetable_periods_teaching_number_key")
      .on(table.schoolId, table.academicYearId, table.periodNumber)
      .where(sql`${table.status} <> 'archived' AND ${table.periodNumber} IS NOT NULL`),
  ],
)

export const timetableEntries = pgTable(
  "timetable_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => staffProfiles.id),
    roomId: uuid("room_id")
      .notNull()
      .references(() => schoolRooms.id),
    periodId: uuid("period_id")
      .notNull()
      .references(() => timetablePeriods.id),
    dayOfWeek: integer("day_of_week").notNull(),
    notes: text("notes"),
    effectiveFrom: date("effective_from"),
    effectiveUntil: date("effective_until"),
    status: timetableEntryStatus("status").notNull().default("active"),
    revision: integer("revision").notNull().default(1),
    createdByAdminId: uuid("created_by_admin_id").references(() => schoolAdminAccounts.id),
    updatedByAdminId: uuid("updated_by_admin_id").references(() => schoolAdminAccounts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("timetable_entries_section_idx").on(table.schoolId, table.academicYearId, table.sectionId),
    index("timetable_entries_teacher_idx").on(table.schoolId, table.academicYearId, table.teacherId),
    index("timetable_entries_room_idx").on(table.schoolId, table.roomId),
    index("timetable_entries_period_idx").on(table.schoolId, table.periodId),
  ],
)

export const timetableOverrides = pgTable(
  "timetable_overrides",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => timetableEntries.id, { onDelete: "cascade" }),
    occurrenceDate: date("occurrence_date").notNull(),
    kind: timetableOverrideKind("kind").notNull(),
    reason: timetableSuspensionReason("reason"),
    description: text("description"),
    scope: timetableSuspensionScope("scope").notNull().default("occurrence"),
    targetDate: date("target_date"),
    targetPeriodId: uuid("target_period_id").references(() => timetablePeriods.id),
    createdByAdminId: uuid("created_by_admin_id").references(() => schoolAdminAccounts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    supersededAt: timestamp("superseded_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("timetable_overrides_active_kind_key")
      .on(table.entryId, table.occurrenceDate, table.kind)
      .where(sql`${table.supersededAt} IS NULL`),
    index("timetable_overrides_entry_idx").on(table.schoolId, table.entryId),
    index("timetable_overrides_target_idx").on(table.schoolId, table.targetDate),
  ],
)

export const timetablePeriodClosures = pgTable(
  "timetable_period_closures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    periodId: uuid("period_id")
      .notNull()
      .references(() => timetablePeriods.id),
    occurrenceDate: date("occurrence_date").notNull(),
    sectionId: uuid("section_id").references(() => sections.id),
    reason: timetableSuspensionReason("reason").notNull(),
    description: text("description"),
    createdByAdminId: uuid("created_by_admin_id").references(() => schoolAdminAccounts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    restoredAt: timestamp("restored_at", { withTimezone: true }),
  },
  (table) => [
    index("timetable_period_closures_date_idx").on(table.schoolId, table.occurrenceDate, table.periodId),
    uniqueIndex("timetable_period_closures_schoolwide_key")
      .on(table.schoolId, table.periodId, table.occurrenceDate)
      .where(sql`${table.sectionId} IS NULL AND ${table.restoredAt} IS NULL`),
    uniqueIndex("timetable_period_closures_section_key")
      .on(table.schoolId, table.periodId, table.occurrenceDate, table.sectionId)
      .where(sql`${table.sectionId} IS NOT NULL AND ${table.restoredAt} IS NULL`),
  ],
)

export const timetableHolidayAcknowledgements = pgTable(
  "timetable_holiday_acknowledgements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    calendarEntryId: uuid("calendar_entry_id"),
    defaultKey: text("default_key"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    affectedCount: integer("affected_count").notNull(),
    createdByAdminId: uuid("created_by_admin_id").references(() => schoolAdminAccounts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("timetable_holiday_ack_school_idx").on(table.schoolId, table.startDate)],
)
