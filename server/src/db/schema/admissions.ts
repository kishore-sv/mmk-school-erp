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
  storageUploads,
} from "./platform"

export const admissionApplicationStatus = pgEnum("admission_application_status", [
  "draft",
  "submitted",
  "under_review",
  "correction_required",
  "accepted",
  "rejected",
  "withdrawn",
  "enrolled",
])

export const admissionApplicationPaymentStatus = pgEnum("admission_application_payment_status", [
  "not_required",
  "pending",
  "paid",
  "failed",
])

export const admissionDocumentVerificationStatus = pgEnum("admission_document_verification_status", [
  "pending",
  "verified",
  "rejected",
])

export const admissionEventVisibility = pgEnum("admission_event_visibility", ["parent_visible", "admin_only"])

export const schoolAdmissionApplicationCounters = pgTable("school_admission_application_counters", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  nextNumber: integer("next_number").notNull().default(1),
})

export const admissionApplicantAccounts = pgTable(
  "admission_applicant_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("admission_applicant_accounts_school_email").on(table.schoolId, table.email)],
)

export const admissionApplicantSessions = pgTable(
  "admission_applicant_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    applicantAccountId: uuid("applicant_account_id")
      .notNull()
      .references(() => admissionApplicantAccounts.id, { onDelete: "cascade" }),
    refreshTokenHash: text("refresh_token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("admission_applicant_sessions_refresh_hash").on(table.refreshTokenHash)],
)

export const admissionApplications = pgTable(
  "admission_applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    applicationNumber: text("application_number").notNull(),
    status: admissionApplicationStatus("status").notNull().default("draft"),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "restrict" }),
    applicantAccountId: uuid("applicant_account_id").references(() => admissionApplicantAccounts.id, {
      onDelete: "set null",
    }),
    applicantFirstName: text("applicant_first_name").notNull(),
    applicantLastName: text("applicant_last_name").notNull(),
    dateOfBirth: date("date_of_birth").notNull(),
    gender: text("gender"),
    addressLine1: text("address_line1"),
    addressLine2: text("address_line2"),
    city: text("city"),
    state: text("state"),
    postalCode: text("postal_code"),
    previousSchool: text("previous_school"),
    parentFirstName: text("parent_first_name"),
    parentLastName: text("parent_last_name"),
    parentEmail: text("parent_email"),
    parentPhone: text("parent_phone"),
    parentAddressLine1: text("parent_address_line1"),
    linkedParentProfileId: uuid("linked_parent_profile_id").references(() => parentProfiles.id, {
      onDelete: "set null",
    }),
    formData: jsonb("form_data").notNull().default({}),
    formConfigVersion: integer("form_config_version").notNull().default(1),
    paymentStatus: admissionApplicationPaymentStatus("payment_status").notNull().default("not_required"),
    applicationFeeAmountPaise: integer("application_fee_amount_paise"),
    paymentTransactionRef: text("payment_transaction_ref"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    activeCorrectionRequestId: uuid("active_correction_request_id"),
    correctionDeadline: date("correction_deadline"),
    rejectionReason: text("rejection_reason"),
    enrolledStudentId: uuid("enrolled_student_id"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true }),
    statusVersion: integer("status_version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("admission_applications_school_number").on(table.schoolId, table.applicationNumber),
    index("admission_applications_school_status").on(table.schoolId, table.status, table.updatedAt),
    index("admission_applications_school_year").on(table.schoolId, table.academicYearId),
    index("admission_applications_school_year_submitted_idx").on(
      table.schoolId,
      table.academicYearId,
      table.submittedAt,
    ),
    index("admission_applications_duplicate_idx").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.dateOfBirth,
    ),
  ],
)

export const admissionApplicationDocuments = pgTable(
  "admission_application_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => admissionApplications.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    documentKey: text("document_key").notNull(),
    label: text("label").notNull(),
    storageUploadId: uuid("storage_upload_id")
      .notNull()
      .references(() => storageUploads.id, { onDelete: "restrict" }),
    verificationStatus: admissionDocumentVerificationStatus("verification_status").notNull().default("pending"),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("admission_application_documents_app_idx").on(table.applicationId),
    uniqueIndex("admission_application_documents_app_key").on(table.applicationId, table.documentKey),
  ],
)

export const admissionApplicationEvents = pgTable(
  "admission_application_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => admissionApplications.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    summary: text("summary").notNull(),
    visibility: admissionEventVisibility("visibility").notNull().default("parent_visible"),
    actorKind: text("actor_kind"),
    actorId: uuid("actor_id"),
    actorLabel: text("actor_label"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("admission_application_events_app_idx").on(table.applicationId, table.createdAt),
    index("admission_application_events_school_created_idx").on(table.schoolId, table.createdAt),
  ],
)

export const admissionApplicationAdminNotes = pgTable(
  "admission_application_admin_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => admissionApplications.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    authorAdminId: uuid("author_admin_id")
      .notNull()
      .references(() => schoolAdminAccounts.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_application_admin_notes_app_idx").on(table.applicationId, table.createdAt)],
)

export const admissionApplicationCorrectionRequests = pgTable(
  "admission_application_correction_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => admissionApplications.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    requestedByAdminId: uuid("requested_by_admin_id")
      .notNull()
      .references(() => schoolAdminAccounts.id, { onDelete: "restrict" }),
    fieldKeys: jsonb("field_keys").notNull().default([]),
    documentKeys: jsonb("document_keys").notNull().default([]),
    instructions: text("instructions").notNull(),
    deadline: date("deadline"),
    fulfilledAt: timestamp("fulfilled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_correction_requests_app_idx").on(table.applicationId)],
)

export const admissionsTables = {
  schoolAdmissionApplicationCounters,
  admissionApplicantAccounts,
  admissionApplicantSessions,
  admissionApplications,
  admissionApplicationDocuments,
  admissionApplicationEvents,
  admissionApplicationAdminNotes,
  admissionApplicationCorrectionRequests,
}