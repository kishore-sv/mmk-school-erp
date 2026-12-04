import { sql } from "drizzle-orm"
import { date, index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"

import { staffProfiles } from "./people-management"
import {
  academicYears,
  grades,
  schoolAdminAccounts,
  schools,
  sections,
  storageUploads,
  subjects,
  tenants,
} from "./platform"

export const homeworkStatus = pgEnum("homework_status", ["draft", "published", "archived"])

export const homeworkActorKind = pgEnum("homework_actor_kind", ["school_admin", "staff"])

export const sectionHomework = pgTable(
  "section_homework",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id").references(() => staffProfiles.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    homeworkDate: date("homework_date").notNull(),
    status: homeworkStatus("status").notNull().default("draft"),
    createdByKind: homeworkActorKind("created_by_kind").notNull(),
    createdById: uuid("created_by_id").notNull(),
    updatedByKind: homeworkActorKind("updated_by_kind"),
    updatedById: uuid("updated_by_id"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    archivedByKind: homeworkActorKind("archived_by_kind"),
    archivedById: uuid("archived_by_id"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("section_homework_scope_date_idx").on(
      table.schoolId,
      table.academicYearId,
      table.sectionId,
      table.homeworkDate,
    ),
    index("section_homework_teacher_idx").on(table.schoolId, table.teacherId, table.homeworkDate),
    index("section_homework_status_idx").on(table.schoolId, table.status, table.homeworkDate),
  ],
)

export const homeworkAttachments = pgTable(
  "homework_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    homeworkId: uuid("homework_id")
      .notNull()
      .references(() => sectionHomework.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    storageUploadId: uuid("storage_upload_id")
      .notNull()
      .references(() => storageUploads.id, { onDelete: "restrict" }),
    displayName: text("display_name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("homework_attachments_homework_idx").on(table.homeworkId),
    index("homework_attachments_school_idx").on(table.schoolId),
  ],
)

export const homeworkTables = {
  sectionHomework,
  homeworkAttachments,
}