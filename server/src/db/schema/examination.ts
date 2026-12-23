import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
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
  schoolAdminAccounts,
  schools,
  sections,
  studentEnrollments,
  subjects,
} from "./platform"
import { staffProfiles } from "./people-management"

export const examStructureEntryStatus = pgEnum("exam_structure_entry_status", [
  "active",
  "inactive",
  "archived",
])

export const examinationStatus = pgEnum("examination_status", [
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

export const examMarksSubmissionStatus = pgEnum("exam_marks_submission_status", [
  "not_started",
  "draft",
  "submitted",
  "under_review",
  "correction_required",
  "approved",
  "locked",
])

export const examStudentResultStatus = pgEnum("exam_student_result_status", [
  "present",
  "absent",
  "exempt",
])

export const examEvaluatorSource = pgEnum("exam_evaluator_source", [
  "teacher_assignment",
  "admin_override",
])

export const examPublicationStatus = pgEnum("exam_publication_status", ["published", "superseded"])

export const examinationTimetableStatus = pgEnum("examination_timetable_status", [
  "draft",
  "published",
  "revised",
])

export const examinationHallTicketBatchStatus = pgEnum("examination_hall_ticket_batch_status", [
  "pending",
  "generating",
  "ready",
  "published",
  "outdated",
])

export const examinationHallTicketStatus = pgEnum("examination_hall_ticket_status", [
  "pending",
  "generated",
  "failed",
  "outdated",
])

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}

/** Reusable examination pattern slot for a year + class + section (e.g. FA-1, Mid-Term). */
export const examStructureEntries = pgTable(
  "exam_structure_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code"),
    displayOrder: integer("display_order").notNull().default(0),
    description: text("description"),
    category: text("category"),
    status: examStructureEntryStatus("status").notNull().default("active"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("exam_structure_entries_scope_name_key").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.sectionId,
      table.name,
    ),
    index("exam_structure_entries_scope_idx").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.sectionId,
    ),
  ],
)

export const examStructureEntrySubjects = pgTable(
  "exam_structure_entry_subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    structureEntryId: uuid("structure_entry_id")
      .notNull()
      .references(() => examStructureEntries.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    maxMarks: integer("max_marks").notNull(),
    passingMarks: integer("passing_marks"),
    includeInFinal: boolean("include_in_final").notNull().default(true),
    instructions: text("instructions"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("exam_structure_entry_subjects_entry_subject_key").on(
      table.structureEntryId,
      table.subjectId,
    ),
    index("exam_structure_entry_subjects_school_entry_idx").on(table.schoolId, table.structureEntryId),
  ],
)

export const examStructureSubjectComponents = pgTable(
  "exam_structure_subject_components",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    structureEntrySubjectId: uuid("structure_entry_subject_id")
      .notNull()
      .references(() => examStructureEntrySubjects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    maxMarks: integer("max_marks").notNull(),
    displayOrder: integer("display_order").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("exam_structure_subject_components_name_key").on(
      table.structureEntrySubjectId,
      table.name,
    ),
  ],
)

/** Conducted examination for a specific academic year, class, section and structure entry. */
export const examinations = pgTable(
  "examinations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    structureEntryId: uuid("structure_entry_id")
      .notNull()
      .references(() => examStructureEntries.id, { onDelete: "restrict" }),
    examStartDate: date("exam_start_date"),
    examEndDate: date("exam_end_date"),
    description: text("description"),
    marksEntryOpensAt: timestamp("marks_entry_opens_at", { withTimezone: true }),
    marksEntryClosesAt: timestamp("marks_entry_closes_at", { withTimezone: true }),
    status: examinationStatus("status").notNull().default("draft"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("examinations_scope_structure_key").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.sectionId,
      table.structureEntryId,
    ),
    index("examinations_list_idx").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.sectionId,
      table.status,
    ),
  ],
)

export const examinationSubjectConfigs = pgTable(
  "examination_subject_configs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    examinationId: uuid("examination_id")
      .notNull()
      .references(() => examinations.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    maxMarks: integer("max_marks").notNull(),
    passingMarks: integer("passing_marks"),
    includeInFinal: boolean("include_in_final").notNull().default(true),
    instructions: text("instructions"),
    examDate: date("exam_date"),
    examStartTime: text("exam_start_time"),
    examEndTime: text("exam_end_time"),
    roomName: text("room_name"),
    scheduleInstructions: text("schedule_instructions"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("examination_subject_configs_exam_subject_key").on(table.examinationId, table.subjectId),
    index("examination_subject_configs_exam_idx").on(table.schoolId, table.examinationId),
  ],
)

export const examinationSubjectComponents = pgTable(
  "examination_subject_components",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    examinationSubjectConfigId: uuid("examination_subject_config_id")
      .notNull()
      .references(() => examinationSubjectConfigs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    maxMarks: integer("max_marks").notNull(),
    displayOrder: integer("display_order").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("examination_subject_components_name_key").on(
      table.examinationSubjectConfigId,
      table.name,
    ),
  ],
)

export const examinationMarksAssignments = pgTable(
  "examination_marks_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    examinationId: uuid("examination_id")
      .notNull()
      .references(() => examinations.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    evaluatorStaffId: uuid("evaluator_staff_id")
      .notNull()
      .references(() => staffProfiles.id, { onDelete: "restrict" }),
    evaluatorSource: examEvaluatorSource("evaluator_source").notNull().default("teacher_assignment"),
    teacherAssignmentId: uuid("teacher_assignment_id"),
    eligibleStudentCount: integer("eligible_student_count").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("examination_marks_assignments_exam_subject_key").on(table.examinationId, table.subjectId),
    index("examination_marks_assignments_evaluator_idx").on(
      table.schoolId,
      table.examinationId,
      table.evaluatorStaffId,
    ),
  ],
)

export const examinationMarksSubmissions = pgTable(
  "examination_marks_submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => examinationMarksAssignments.id, { onDelete: "cascade" }),
    status: examMarksSubmissionStatus("status").notNull().default("not_started"),
    submittedByStaffId: uuid("submitted_by_staff_id").references(() => staffProfiles.id, {
      onDelete: "set null",
    }),
    submittedByAdminId: uuid("submitted_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    approvedByAdminId: uuid("approved_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    returnReason: text("return_reason"),
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    revisionNumber: integer("revision_number").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("examination_marks_submissions_assignment_key").on(table.assignmentId),
    index("examination_marks_submissions_status_idx").on(table.schoolId, table.status),
  ],
)

export const examinationMarksSubmissionRevisions = pgTable(
  "examination_marks_submission_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => examinationMarksSubmissions.id, { onDelete: "cascade" }),
    revisionNumber: integer("revision_number").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    reason: text("reason"),
    createdByStaffId: uuid("created_by_staff_id").references(() => staffProfiles.id, {
      onDelete: "set null",
    }),
    createdByAdminId: uuid("created_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("examination_marks_submission_revisions_key").on(table.submissionId, table.revisionNumber),
  ],
)

export const examinationStudentSubjectResults = pgTable(
  "examination_student_subject_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    examinationId: uuid("examination_id")
      .notNull()
      .references(() => examinations.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    studentEnrollmentId: uuid("student_enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "cascade" }),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => examinationMarksSubmissions.id, { onDelete: "restrict" }),
    status: examStudentResultStatus("status").notNull().default("present"),
    marksObtained: numeric("marks_obtained", { precision: 8, scale: 2 }),
    componentMarks: jsonb("component_marks"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("examination_student_subject_results_key").on(
      table.examinationId,
      table.subjectId,
      table.studentEnrollmentId,
    ),
    index("examination_student_subject_results_exam_idx").on(table.schoolId, table.examinationId),
  ],
)

export const examinationPublications = pgTable(
  "examination_publications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    examinationId: uuid("examination_id")
      .notNull()
      .references(() => examinations.id, { onDelete: "restrict" }),
    versionNumber: integer("version_number").notNull().default(1),
    status: examPublicationStatus("status").notNull().default("published"),
    publishedByAdminId: uuid("published_by_admin_id")
      .notNull()
      .references(() => schoolAdminAccounts.id, { onDelete: "restrict" }),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    gradingPassPercentage: numeric("grading_pass_percentage", { precision: 5, scale: 2 }).notNull(),
    gradingBandsSnapshot: jsonb("grading_bands_snapshot").notNull(),
    resultsSnapshot: jsonb("results_snapshot").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("examination_publications_exam_version_key").on(table.examinationId, table.versionNumber),
    index("examination_publications_school_exam_idx").on(table.schoolId, table.examinationId, table.status),
  ],
)

export const examinationTimetableMeta = pgTable("examination_timetable_meta", {
  examinationId: uuid("examination_id")
    .primaryKey()
    .references(() => examinations.id, { onDelete: "cascade" }),
  schoolId: uuid("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  status: examinationTimetableStatus("status").notNull().default("draft"),
  generalInstructions: text("general_instructions"),
  publishedVersionNumber: integer("published_version_number"),
  lastPublishedAt: timestamp("last_published_at", { withTimezone: true }),
  lastPublishedByAdminId: uuid("last_published_by_admin_id").references(() => schoolAdminAccounts.id, {
    onDelete: "set null",
  }),
  ...timestamps,
})

export const examinationTimetablePublications = pgTable(
  "examination_timetable_publications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    examinationId: uuid("examination_id")
      .notNull()
      .references(() => examinations.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    scheduleSnapshot: jsonb("schedule_snapshot").notNull(),
    generalInstructions: text("general_instructions"),
    publishedByAdminId: uuid("published_by_admin_id")
      .notNull()
      .references(() => schoolAdminAccounts.id, { onDelete: "restrict" }),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("examination_timetable_publications_exam_version_key").on(
      table.examinationId,
      table.versionNumber,
    ),
    index("examination_timetable_publications_school_exam_idx").on(table.schoolId, table.examinationId),
  ],
)

export const examinationDocumentPdfSettings = pgTable("examination_document_pdf_settings", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  showLogo: boolean("show_logo").notNull().default(true),
  showStudentPhoto: boolean("show_student_photo").notNull().default(true),
  showAddress: boolean("show_address").notNull().default(true),
  showContactDetails: boolean("show_contact_details").notNull().default(true),
  showSignatureArea: boolean("show_signature_area").notNull().default(false),
  showSealArea: boolean("show_seal_area").notNull().default(false),
  showSubjectCode: boolean("show_subject_code").notNull().default(false),
  showExaminationInstructions: boolean("show_examination_instructions").notNull().default(true),
  hallTicketInstructions: jsonb("hall_ticket_instructions").$type<string[] | null>(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const examinationHallTicketBatches = pgTable(
  "examination_hall_ticket_batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    examinationId: uuid("examination_id")
      .notNull()
      .references(() => examinations.id, { onDelete: "cascade" }),
    timetablePublicationVersion: integer("timetable_publication_version").notNull(),
    pdfSettingsHash: text("pdf_settings_hash").notNull(),
    status: examinationHallTicketBatchStatus("status").notNull().default("pending"),
    studentCount: integer("student_count").notNull().default(0),
    generatedCount: integer("generated_count").notNull().default(0),
    failedCount: integer("failed_count").notNull().default(0),
    publishedByAdminId: uuid("published_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("examination_hall_ticket_batches_school_exam_idx").on(table.schoolId, table.examinationId, table.status),
  ],
)

export const examinationHallTickets = pgTable(
  "examination_hall_tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => examinationHallTicketBatches.id, { onDelete: "cascade" }),
    examinationId: uuid("examination_id")
      .notNull()
      .references(() => examinations.id, { onDelete: "cascade" }),
    studentEnrollmentId: uuid("student_enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "cascade" }),
    status: examinationHallTicketStatus("status").notNull().default("pending"),
    pdfObjectKey: text("pdf_object_key"),
    contentHash: text("content_hash"),
    errorMessage: text("error_message"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("examination_hall_tickets_batch_enrollment_key").on(table.batchId, table.studentEnrollmentId),
    index("examination_hall_tickets_school_exam_idx").on(table.schoolId, table.examinationId, table.status),
  ],
)

export const reportCardDisplaySettings = pgTable("report_card_display_settings", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  showLogo: boolean("show_logo").notNull().default(true),
  showAddress: boolean("show_address").notNull().default(true),
  showClassTeacherRemarks: boolean("show_class_teacher_remarks").notNull().default(false),
  showPrincipalRemarks: boolean("show_principal_remarks").notNull().default(false),
  showGrade: boolean("show_grade").notNull().default(true),
  showPercentage: boolean("show_percentage").notNull().default(true),
  showRank: boolean("show_rank").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const examinationTables = {
  examStructureEntries,
  examStructureEntrySubjects,
  examStructureSubjectComponents,
  examinations,
  examinationSubjectConfigs,
  examinationSubjectComponents,
  examinationMarksAssignments,
  examinationMarksSubmissions,
  examinationMarksSubmissionRevisions,
  examinationStudentSubjectResults,
  examinationPublications,
  examinationTimetableMeta,
  examinationTimetablePublications,
  examinationDocumentPdfSettings,
  examinationHallTicketBatches,
  examinationHallTickets,
  reportCardDisplaySettings,
}