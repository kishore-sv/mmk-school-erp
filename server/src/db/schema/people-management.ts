import { sql } from "drizzle-orm"
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import {
  academicYears,
  grades,
  parentProfiles,
  schoolAdminAccounts,
  schools,
  sections,
  studentAccountStatus,
  studentGender,
  subjects,
} from "./platform"

export const staffEmploymentType = pgEnum("staff_employment_type", [
  "full_time",
  "part_time",
  "contract",
  "temporary",
])

export const staffEmploymentStatus = pgEnum("staff_employment_status", ["active", "on_leave", "inactive"])

export const staffProfileStatus = pgEnum("staff_profile_status", ["active", "inactive", "archived"])

export const departmentStatus = pgEnum("department_status", ["active", "archived"])

export const assignmentStatus = pgEnum("assignment_status", ["active", "archived"])

export const staffDraftStatus = pgEnum("staff_draft_status", ["draft", "submitted", "discarded"])

export const parentDraftStatus = pgEnum("parent_draft_status", ["draft", "submitted", "discarded"])

export const peopleImportKind = pgEnum("people_import_kind", ["student", "teacher"])

export const peopleImportBatchStatus = pgEnum("people_import_batch_status", [
  "previewed",
  "processing",
  "completed",
  "failed",
])

export const peopleImportRowStatus = pgEnum("people_import_row_status", ["valid", "warning", "error", "duplicate"])

export const schoolDepartments = pgTable(
  "school_departments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    description: text("description"),
    headStaffId: uuid("head_staff_id"),
    status: departmentStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("school_departments_school_code_key").on(table.schoolId, table.code),
    uniqueIndex("school_departments_school_name_key").on(table.schoolId, table.name),
  ],
)

export const schoolStaffCounters = pgTable("school_staff_counters", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  nextNumber: integer("next_number").notNull().default(1),
})

export const schoolParentCounters = pgTable("school_parent_counters", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  nextNumber: integer("next_number").notNull().default(1),
})

export const staffProfiles = pgTable(
  "staff_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    employeeId: text("employee_id").notNull(),
    staffNumber: text("staff_number").notNull(),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name"),
    lastName: text("last_name").notNull(),
    displayName: text("display_name").notNull(),
    dateOfBirth: date("date_of_birth"),
    gender: studentGender("gender"),
    bloodGroup: text("blood_group"),
    photoObjectKey: text("photo_object_key"),
    personalEmail: text("personal_email"),
    personalPhone: text("personal_phone"),
    personalPhoneAlt: text("personal_phone_alt"),
    departmentId: uuid("department_id").references(() => schoolDepartments.id, { onDelete: "set null" }),
    designation: text("designation").notNull(),
    employmentType: staffEmploymentType("employment_type").notNull().default("full_time"),
    employmentStatus: staffEmploymentStatus("employment_status").notNull().default("active"),
    joiningDate: date("joining_date").notNull(),
    reportingManagerId: uuid("reporting_manager_id"),
    workEmail: text("work_email").notNull(),
    workPhone: text("work_phone"),
    qualification: text("qualification"),
    specialization: text("specialization"),
    yearsExperience: integer("years_experience"),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2"),
    city: text("city").notNull(),
    state: text("state").notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull(),
    emergencyContactName: text("emergency_contact_name"),
    emergencyContactRelationship: text("emergency_contact_relationship"),
    emergencyContactPhone: text("emergency_contact_phone"),
    internalNotes: text("internal_notes"),
    status: staffProfileStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_profiles_school_employee_id_key").on(table.schoolId, table.employeeId),
    uniqueIndex("staff_profiles_school_staff_number_key").on(table.schoolId, table.staffNumber),
    index("staff_profiles_school_department_idx").on(table.schoolId, table.departmentId),
  ],
)

export const staffRegistrationDrafts = pgTable("staff_registration_drafts", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  adminAccountId: uuid("admin_account_id")
    .notNull()
    .references(() => schoolAdminAccounts.id, { onDelete: "cascade" }),
  payload: jsonb("payload").notNull().default({}),
  status: staffDraftStatus("status").notNull().default("draft"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const staffAccounts = pgTable(
  "staff_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    loginUsername: text("login_username").notNull(),
    passwordHash: text("password_hash").notNull(),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    status: studentAccountStatus("status").notNull().default("active"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    provisionedAt: timestamp("provisioned_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_accounts_staff_key").on(table.staffId),
    uniqueIndex("staff_accounts_school_username_key").on(table.schoolId, table.loginUsername),
  ],
)

export const teacherSubjectAssignments = pgTable(
  "teacher_subject_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    gradeId: uuid("grade_id").references(() => grades.id, { onDelete: "set null" }),
    sectionId: uuid("section_id").references(() => sections.id, { onDelete: "set null" }),
    isPrimary: boolean("is_primary").notNull().default(false),
    status: assignmentStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("teacher_subject_assignments_staff_year_idx").on(table.schoolId, table.staffId, table.academicYearId),
  ],
)

export const teacherSectionAssignments = pgTable(
  "teacher_section_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    status: assignmentStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("teacher_section_assignments_staff_year_idx").on(table.schoolId, table.staffId, table.academicYearId),
  ],
)

export const classTeacherAssignments = pgTable(
  "class_teacher_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    status: assignmentStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("class_teacher_assignments_staff_year_idx").on(table.schoolId, table.staffId, table.academicYearId),
    index("class_teacher_assignments_section_year_idx").on(table.schoolId, table.sectionId, table.academicYearId),
  ],
)

export const parentRegistrationDrafts = pgTable("parent_registration_drafts", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  adminAccountId: uuid("admin_account_id")
    .notNull()
    .references(() => schoolAdminAccounts.id, { onDelete: "cascade" }),
  payload: jsonb("payload").notNull().default({}),
  status: parentDraftStatus("status").notNull().default("draft"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const parentAccounts = pgTable(
  "parent_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    parentProfileId: uuid("parent_profile_id")
      .notNull()
      .references(() => parentProfiles.id, { onDelete: "cascade" }),
    loginUsername: text("login_username").notNull(),
    passwordHash: text("password_hash").notNull(),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    status: studentAccountStatus("status").notNull().default("active"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    provisionedAt: timestamp("provisioned_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("parent_accounts_parent_key").on(table.parentProfileId),
    uniqueIndex("parent_accounts_school_username_key").on(table.schoolId, table.loginUsername),
  ],
)

export const peopleImportBatches = pgTable(
  "people_import_batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    actorAdminId: uuid("actor_admin_id")
      .notNull()
      .references(() => schoolAdminAccounts.id),
    kind: peopleImportKind("kind").notNull(),
    status: peopleImportBatchStatus("status").notNull().default("previewed"),
    originalFilename: text("original_filename"),
    summary: jsonb("summary"),
    confirmIdempotencyKey: text("confirm_idempotency_key"),
    totalRows: integer("total_rows").notNull().default(0),
    validRows: integer("valid_rows").notNull().default(0),
    warningRows: integer("warning_rows").notNull().default(0),
    errorRows: integer("error_rows").notNull().default(0),
    duplicateRows: integer("duplicate_rows").notNull().default(0),
    importedCount: integer("imported_count").notNull().default(0),
    skippedCount: integer("skipped_count").notNull().default(0),
    failedCount: integer("failed_count").notNull().default(0),
    parentsCreatedCount: integer("parents_created_count").notNull().default(0),
    parentsLinkedCount: integer("parents_linked_count").notNull().default(0),
    portalAccountsCreated: integer("portal_accounts_created").notNull().default(0),
    errorMessage: text("error_message"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("people_import_batches_school_created_idx").on(table.schoolId, table.createdAt),
    uniqueIndex("people_import_batches_idempotency_key")
      .on(table.schoolId, table.confirmIdempotencyKey)
      .where(sql`confirm_idempotency_key IS NOT NULL`),
  ],
)

export const peopleImportRows = pgTable(
  "people_import_rows",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => peopleImportBatches.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    rowNumber: integer("row_number").notNull(),
    originalValues: jsonb("original_values").notNull(),
    mappedPayload: jsonb("mapped_payload"),
    status: peopleImportRowStatus("status").notNull(),
    issues: jsonb("issues").notNull().default([]),
    previewLabel: text("preview_label"),
    resultEntityId: uuid("result_entity_id"),
    resultError: text("result_error"),
    parentsCreated: integer("parents_created").notNull().default(0),
    parentsLinked: integer("parents_linked").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("people_import_rows_batch_row_idx").on(table.batchId, table.rowNumber)],
)

export const peopleManagementTables = {
  schoolDepartments,
  schoolStaffCounters,
  schoolParentCounters,
  staffProfiles,
  staffRegistrationDrafts,
  staffAccounts,
  teacherSubjectAssignments,
  teacherSectionAssignments,
  classTeacherAssignments,
  parentRegistrationDrafts,
  parentAccounts,
  peopleImportBatches,
  peopleImportRows,
}