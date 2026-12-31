import { sql } from "drizzle-orm"
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

export const platformAdminStatus = pgEnum("platform_admin_status", [
  "active",
  "disabled",
])

export const tenantStatus = pgEnum("tenant_status", ["active", "archived"])

export const schoolStatus = pgEnum("school_status", [
  "active",
  "suspended",
  "archived",
])

export const provisioningStatus = pgEnum("school_provisioning_status", [
  "ready",
  "failed",
])

export const commercialStatus = pgEnum("school_commercial_status", [
  "scheduled",
  "active",
  "ended",
])

export const billingModel = pgEnum("school_billing_model", [
  "per_student",
  "custom",
])

export const billingFrequency = pgEnum("school_billing_frequency", [
  "monthly",
  "quarterly",
  "annual",
  "custom",
])

export const schoolAdminInviteStatus = pgEnum("school_admin_invite_status", [
  "pending_invitation",
  "active",
  "disabled",
  "suspended",
])

export const invitationDeliveryStatus = pgEnum("invitation_delivery_status", [
  "not_configured",
  "queued",
  "previewed",
  "sent",
  "failed",
])

export const emailJobPriority = pgEnum("email_job_priority", [
  "critical",
  "high",
  "normal",
  "low",
])

export const emailJobStatus = pgEnum("email_job_status", [
  "queued",
  "processing",
  "previewed",
  "sent",
  "delivered",
  "failed",
  "dead",
  "bounced",
  "complained",
])

export const storageUploadPurpose = pgEnum("storage_upload_purpose", [
  "logo",
  "banner",
  "principal_signature",
  "school_seal",
  "student_photo",
  "teacher_photo",
  "parent_photo",
  "announcement_attachment",
  "announcement_footer_image",
  "homework_attachment",
  "admission_document",
  "admission_portal_asset",
  "admission_enquiry_attachment",
  "support_ticket_attachment",
  "admin_email_attachment",
  "transport_driver_photo",
])

export const adminEmailSenderVerificationStatus = pgEnum("admin_email_sender_verification_status", [
  "unknown",
  "verified",
  "not_verified",
  "pending",
])

export const adminComposedEmailStatus = pgEnum("admin_composed_email_status", [
  "queued",
  "processing",
  "previewed",
  "sent",
  "delivered",
  "failed",
  "dead",
  "bounced",
  "complained",
])

export const studentStatus = pgEnum("student_status", ["active", "inactive", "archived"])

export const studentGender = pgEnum("student_gender", [
  "female",
  "male",
  "other",
  "prefer_not_to_say",
])

export const studentEnrollmentStatus = pgEnum("student_enrollment_status", [
  "active",
  "transferred",
  "withdrawn",
  "completed",
  "archived",
])

export const guardianRelationshipType = pgEnum("guardian_relationship_type", [
  "father",
  "mother",
  "guardian",
  "grandparent",
  "other",
])

export const guardianRelationshipStatus = pgEnum("guardian_relationship_status", ["active", "inactive"])

export const studentAccountStatus = pgEnum("student_account_status", ["disabled", "active", "locked"])

export const studentDraftStatus = pgEnum("student_draft_status", ["draft", "submitted", "discarded"])

export const parentProfileStatus = pgEnum("parent_profile_status", ["active", "inactive", "archived"])

export const storageUploadStatus = pgEnum("storage_upload_status", [
  "pending",
  "uploaded",
  "completed",
  "aborted",
  "failed",
])

export const actorKind = pgEnum("actor_kind", ["platform_admin", "school_admin", "portal_teacher"])

export const academicYearStatus = pgEnum("academic_year_status", [
  "draft",
  "upcoming",
  "active",
  "completed",
  "archived",
])

export const schoolShiftStatus = pgEnum("school_shift_status", ["active", "inactive"])

export const calendarEntryKind = pgEnum("calendar_entry_kind", ["holiday", "event"])

export const gradeLevelCategory = pgEnum("grade_level_category", [
  "pre_primary",
  "primary",
  "upper_primary",
  "secondary",
  "higher_secondary",
  "other",
])

export const academicEntityStatus = pgEnum("academic_entity_status", ["active", "inactive", "archived"])

export const subjectCategory = pgEnum("subject_category", [
  "language_1",
  "language_2",
  "language_3",
  "language",
  "mathematics",
  "science",
  "social_science",
  "computer_studies",
  "arts",
  "physical_education",
  "other",
])

export const subjectClassification = pgEnum("subject_classification", ["theory", "practical", "both"])

export const platformSchoolLifecycleAction = pgEnum(
  "platform_school_lifecycle_action",
  ["suspend", "archive"],
)

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}

export const platformAdminUsers = pgTable(
  "platform_admin_users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    status: platformAdminStatus("status").notNull().default("active"),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [uniqueIndex("platform_admin_users_email_key").on(table.email)],
)

export const platformAdminSessions = pgTable(
  "platform_admin_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => platformAdminUsers.id),
    refreshTokenHash: text("refresh_token_hash").notNull(),
    tokenFamilyId: uuid("token_family_id").notNull(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    absoluteExpiresAt: timestamp("absolute_expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("platform_admin_sessions_refresh_hash_key").on(
      table.refreshTokenHash,
    ),
    index("platform_admin_sessions_family_idx").on(table.tokenFamilyId),
    index("platform_admin_sessions_user_idx").on(table.adminUserId),
  ],
)

export const platformAdminPasswordHistory = pgTable(
  "platform_admin_password_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => platformAdminUsers.id),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("platform_admin_password_history_user_idx").on(table.adminUserId),
  ],
)

export const platformAdminAuditLogs = pgTable(
  "platform_admin_audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorAdminId: uuid("actor_admin_id").references(() => platformAdminUsers.id),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    beforeData: jsonb("before_data"),
    afterData: jsonb("after_data"),
    reason: text("reason"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    correlationId: text("correlation_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("platform_admin_audit_logs_created_idx").on(table.createdAt),
    index("platform_admin_audit_logs_entity_idx").on(
      table.entityType,
      table.entityId,
    ),
  ],
)

export const platformAdminLoginAttempts = pgTable(
  "platform_admin_login_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    ipAddress: text("ip_address").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("platform_admin_login_attempts_lookup_idx").on(
      table.email,
      table.ipAddress,
      table.createdAt,
    ),
  ],
)

export const tenants = pgTable(
  "tenants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantKey: text("tenant_key").notNull(),
    status: tenantStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("tenants_tenant_key_key").on(table.tenantKey)],
)

export const schools = pgTable(
  "schools",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    schoolCode: text("school_code").notNull(),
    name: text("name").notNull(),
    website: text("website"),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    schoolType: text("school_type").notNull(),
    board: text("board"),
    country: text("country").notNull(),
    state: text("state").notNull(),
    city: text("city").notNull(),
    postalCode: text("postal_code").notNull(),
    addressLine1: text("address_line_1").notNull(),
    addressLine2: text("address_line_2"),
    description: text("description"),
    logoStorageKey: text("logo_storage_key"),
    bannerStorageKey: text("banner_storage_key"),
    principalSignatureStorageKey: text("principal_signature_storage_key"),
    schoolSealStorageKey: text("school_seal_storage_key"),
    logoUpdatedAt: timestamp("logo_updated_at", { withTimezone: true }),
    bannerUpdatedAt: timestamp("banner_updated_at", { withTimezone: true }),
    principalSignatureUpdatedAt: timestamp("principal_signature_updated_at", { withTimezone: true }),
    schoolSealUpdatedAt: timestamp("school_seal_updated_at", { withTimezone: true }),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    defaultLanguage: text("default_language").notNull().default("en"),
    status: schoolStatus("status").notNull().default("active"),
    provisioningStatus: provisioningStatus("provisioning_status")
      .notNull()
      .default("ready"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    archiveReason: text("archive_reason"),
    createdBy: uuid("created_by").references(() => platformAdminUsers.id),
    updatedBy: uuid("updated_by").references(() => platformAdminUsers.id),
    featuresRevision: integer("features_revision").notNull().default(1),
    featuresUpdatedAt: timestamp("features_updated_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("schools_code_key").on(table.schoolCode),
    uniqueIndex("schools_tenant_code_key").on(table.tenantId, table.schoolCode),
    index("schools_status_idx").on(table.status),
    index("schools_created_idx").on(table.createdAt),
  ],
)

export const platformAdminSchoolActionVerifications = pgTable(
  "platform_admin_school_action_verifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminId: uuid("admin_id")
      .notNull()
      .references(() => platformAdminUsers.id),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    action: platformSchoolLifecycleAction("action").notNull(),
    otpHash: text("otp_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verificationTokenHash: text("verification_token_hash"),
    verificationTokenExpiresAt: timestamp("verification_token_expires_at", {
      withTimezone: true,
    }),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("platform_admin_school_action_verifications_lookup_idx").on(
      table.adminId,
      table.schoolId,
      table.action,
      table.createdAt,
    ),
  ],
)

export const schoolCommercialTerms = pgTable(
  "school_commercial_terms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    billingModel: billingModel("billing_model").notNull(),
    perStudentRate: numeric("per_student_rate", {
      precision: 12,
      scale: 2,
    }).notNull(),
    currency: text("currency").notNull().default("INR"),
    billingFrequency: billingFrequency("billing_frequency").notNull(),
    subscriptionStart: date("subscription_start").notNull(),
    subscriptionEnd: date("subscription_end").notNull(),
    studentLimit: integer("student_limit"),
    notes: text("notes"),
    status: commercialStatus("status").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("school_commercial_terms_school_key").on(table.schoolId),
  ],
)

export const schoolAdminAccounts = pgTable(
  "school_admin_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    passwordHash: text("password_hash"),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    status: schoolAdminInviteStatus("status")
      .notNull()
      .default("pending_invitation"),
    invitationDelivery: invitationDeliveryStatus("invitation_delivery")
      .notNull()
      .default("not_configured"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    superAdminWelcomeSeenAt: timestamp("super_admin_welcome_seen_at", { withTimezone: true }),
    isSuperAdmin: boolean("is_super_admin").notNull().default(false),
    roleId: uuid("role_id"),
    permissionsRevision: integer("permissions_revision").notNull().default(1),
    createdByAdminId: uuid("created_by_admin_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("school_admin_accounts_school_email_key").on(
      table.schoolId,
      table.email,
    ),
  ],
)

export const platformAdminPasswordResets = pgTable(
  "platform_admin_password_resets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => platformAdminUsers.id),
    otpHash: text("otp_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    resetTokenHash: text("reset_token_hash"),
    resetTokenExpiresAt: timestamp("reset_token_expires_at", { withTimezone: true }),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("platform_admin_password_resets_user_idx").on(table.adminUserId, table.createdAt)],
)

export const platformPaymentGatewaySettings = pgTable("platform_payment_gateway_settings", {
  provider: text("provider").primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedByPlatformAdminId: uuid("updated_by_platform_admin_id").references(() => platformAdminUsers.id, {
    onDelete: "set null",
  }),
})

export const platformIdempotencyKeys = pgTable(
  "platform_idempotency_keys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => platformAdminUsers.id),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: text("request_hash").notNull(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("platform_idempotency_actor_key").on(
      table.adminUserId,
      table.idempotencyKey,
    ),
  ],
)

export const schoolAdminSessions = pgTable(
  "school_admin_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminAccountId: uuid("admin_account_id")
      .notNull()
      .references(() => schoolAdminAccounts.id),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    refreshTokenHash: text("refresh_token_hash").notNull(),
    tokenFamilyId: uuid("token_family_id").notNull(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    absoluteExpiresAt: timestamp("absolute_expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("school_admin_sessions_refresh_hash_key").on(table.refreshTokenHash),
    index("school_admin_sessions_family_idx").on(table.tokenFamilyId),
    index("school_admin_sessions_user_idx").on(table.adminAccountId),
  ],
)

export const schoolAdminPasswordHistory = pgTable(
  "school_admin_password_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminAccountId: uuid("admin_account_id")
      .notNull()
      .references(() => schoolAdminAccounts.id),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("school_admin_password_history_user_idx").on(table.adminAccountId),
  ],
)

export const schoolAdminLoginAttempts = pgTable(
  "school_admin_login_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    email: text("email").notNull(),
    ipAddress: text("ip_address").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("school_admin_login_attempts_lookup_idx").on(
      table.schoolId,
      table.email,
      table.ipAddress,
      table.createdAt,
    ),
  ],
)

export const schoolAdminPasswordResets = pgTable(
  "school_admin_password_resets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    adminAccountId: uuid("admin_account_id")
      .notNull()
      .references(() => schoolAdminAccounts.id),
    otpHash: text("otp_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    resetTokenHash: text("reset_token_hash"),
    resetTokenExpiresAt: timestamp("reset_token_expires_at", { withTimezone: true }),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("school_admin_password_resets_admin_idx").on(table.adminAccountId, table.createdAt),
  ],
)

export const academicYears = pgTable(
  "academic_years",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    admissionStartDate: date("admission_start_date"),
    admissionEndDate: date("admission_end_date"),
    status: academicYearStatus("status").notNull().default("draft"),
    description: text("description"),
    createdByAdminId: uuid("created_by_admin_id").references(() => schoolAdminAccounts.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("academic_years_school_code_key").on(table.schoolId, table.code),
    index("academic_years_school_status_idx").on(table.schoolId, table.status),
    index("academic_years_school_dates_idx").on(table.schoolId, table.startDate),
  ],
)

export const schoolShifts = pgTable(
  "school_shifts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    description: text("description"),
    status: schoolShiftStatus("status").notNull().default("active"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("school_shifts_school_code_key").on(table.schoolId, table.code),
    index("school_shifts_school_status_idx").on(table.schoolId, table.status),
  ],
)

export const schoolWorkingDays = pgTable(
  "school_working_days",
  {
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    dayOfWeek: integer("day_of_week").notNull(),
    isWorking: boolean("is_working").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.schoolId, table.dayOfWeek] })],
)

export const schoolCalendarSettings = pgTable("school_calendar_settings", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id),
  useDefaultIndianHolidays: boolean("use_default_indian_holidays").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const schoolCalendarEntries = pgTable(
  "school_calendar_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    kind: calendarEntryKind("kind").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    startTime: text("start_time"),
    endTime: text("end_time"),
    allDay: boolean("all_day").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("school_calendar_entries_school_dates_idx").on(table.schoolId, table.startDate)],
)

export const schoolCalendarDefaultOverrides = pgTable(
  "school_calendar_default_overrides",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    defaultKey: text("default_key").notNull(),
    calendarYear: integer("calendar_year").notNull(),
    hidden: boolean("hidden").notNull().default(false),
    title: text("title"),
    description: text("description"),
    overrideDate: date("override_date"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("school_calendar_default_overrides_school_key_year").on(
      table.schoolId,
      table.defaultKey,
      table.calendarYear,
    ),
  ],
)

export const grades = pgTable(
  "grades",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    displayOrder: integer("display_order").notNull().default(0),
    levelCategory: gradeLevelCategory("level_category").notNull().default("primary"),
    description: text("description"),
    status: academicEntityStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("grades_school_code_key").on(table.schoolId, table.code),
    index("grades_school_order_idx").on(table.schoolId, table.displayOrder),
  ],
)

export const sections = pgTable(
  "sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    studentCapacity: integer("student_capacity"),
    description: text("description"),
    status: academicEntityStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sections_school_year_grade_code_key").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.code,
    ),
    index("sections_school_year_idx").on(table.schoolId, table.academicYearId),
  ],
)

export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    name: text("name").notNull(),
    code: text("code").notNull(),
    description: text("description"),
    category: subjectCategory("category").notNull().default("other"),
    classification: subjectClassification("classification").notNull().default("theory"),
    maxMarks: integer("max_marks"),
    passingMarks: integer("passing_marks"),
    status: academicEntityStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("subjects_school_code_key").on(table.schoolId, table.code)],
)

export const schoolGradingSettings = pgTable("school_grading_settings", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id),
  passPercentage: numeric("pass_percentage", { precision: 5, scale: 2 }).notNull().default("35"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const gradingScaleBands = pgTable(
  "grading_scale_bands",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    label: text("label").notNull(),
    minPercentage: numeric("min_percentage", { precision: 5, scale: 2 }).notNull(),
    maxPercentage: numeric("max_percentage", { precision: 5, scale: 2 }).notNull(),
    displayOrder: integer("display_order").notNull().default(0),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("grading_scale_bands_school_label_key").on(table.schoolId, table.label)],
)

export const schoolStudentCounters = pgTable("school_student_counters", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  nextNumber: integer("next_number").notNull().default(1),
})

/** Shared sequence for student and parent portal login usernames within a school. */
export const schoolPortalLoginCounters = pgTable("school_portal_login_counters", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  nextNumber: integer("next_number").notNull().default(1),
})

export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentNumber: text("student_number").notNull(),
    admissionNumber: text("admission_number"),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name"),
    lastName: text("last_name").notNull(),
    displayName: text("display_name").notNull(),
    dateOfBirth: date("date_of_birth").notNull(),
    gender: studentGender("gender"),
    bloodGroup: text("blood_group"),
    photoObjectKey: text("photo_object_key"),
    nationality: text("nationality"),
    motherTongue: text("mother_tongue"),
    previousSchool: text("previous_school"),
    internalNotes: text("internal_notes"),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2"),
    city: text("city").notNull(),
    state: text("state").notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull(),
    casteCategory: text("caste_category"),
    casteSubcategory: text("caste_subcategory"),
    community: text("community"),
    status: studentStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("students_school_student_number_key").on(table.schoolId, table.studentNumber),
    uniqueIndex("students_school_admission_number_key")
      .on(table.schoolId, table.admissionNumber)
      .where(sql`admission_number IS NOT NULL`),
    index("students_school_status_idx").on(table.schoolId, table.status),
    index("students_school_name_idx").on(table.schoolId, table.displayName),
  ],
)

export const studentYearEndOutcome = pgEnum("student_year_end_outcome", [
  "promoted",
  "retained",
  "completed",
  "withdrawn",
])

export const studentPromotionDecision = pgEnum("student_promotion_decision", [
  "pending",
  "promoted",
  "retained",
  "completed",
  "leaving_school",
])

export const studentPromotionItemStatus = pgEnum("student_promotion_item_status", [
  "pending",
  "ready",
  "completed",
  "skipped",
])

export const studentPromotionBatchStatus = pgEnum("student_promotion_batch_status", [
  "preparing",
  "completed",
  "failed",
])

export const studentEnrollments = pgTable(
  "student_enrollments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id),
    rollNumber: text("roll_number").notNull(),
    enrolledOn: date("enrolled_on").notNull().default(sql`CURRENT_DATE`),
    status: studentEnrollmentStatus("status").notNull().default("active"),
    previousEnrollmentId: uuid("previous_enrollment_id"),
    yearEndOutcome: studentYearEndOutcome("year_end_outcome"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("student_enrollments_student_year_key").on(
      table.schoolId,
      table.studentId,
      table.academicYearId,
    ),
    uniqueIndex("student_enrollments_roll_section_key").on(
      table.schoolId,
      table.academicYearId,
      table.sectionId,
      table.rollNumber,
    ),
    index("student_enrollments_list_idx").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.sectionId,
    ),
  ],
)

export const parentProfiles = pgTable(
  "parent_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    parentNumber: text("parent_number"),
    firstName: text("first_name"),
    middleName: text("middle_name"),
    lastName: text("last_name"),
    fullName: text("full_name").notNull(),
    dateOfBirth: date("date_of_birth"),
    gender: studentGender("gender"),
    photoObjectKey: text("photo_object_key"),
    status: parentProfileStatus("status").notNull().default("active"),
    phone: text("phone").notNull(),
    phoneAlt: text("phone_alt"),
    email: text("email"),
    occupation: text("occupation"),
    addressLine1: text("address_line1"),
    addressLine2: text("address_line2"),
    city: text("city"),
    state: text("state"),
    postalCode: text("postal_code"),
    country: text("country"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("parent_profiles_school_phone_idx").on(table.schoolId, table.phone),
    uniqueIndex("parent_profiles_school_parent_number_key").on(table.schoolId, table.parentNumber),
  ],
)

export const guardianRelationships = pgTable(
  "guardian_relationships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    parentProfileId: uuid("parent_profile_id")
      .notNull()
      .references(() => parentProfiles.id, { onDelete: "cascade" }),
    relationshipType: guardianRelationshipType("relationship_type").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    isEmergencyContact: boolean("is_emergency_contact").notNull().default(false),
    status: guardianRelationshipStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("guardian_relationships_student_idx").on(table.schoolId, table.studentId)],
)

export const studentAccounts = pgTable(
  "student_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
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
    uniqueIndex("student_accounts_student_key").on(table.studentId),
    uniqueIndex("student_accounts_school_username_key").on(table.schoolId, table.loginUsername),
  ],
)

export const studentRegistrationDrafts = pgTable(
  "student_registration_drafts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    adminAccountId: uuid("admin_account_id")
      .notNull()
      .references(() => schoolAdminAccounts.id, { onDelete: "cascade" }),
    payload: jsonb("payload").notNull().default({}),
    status: studentDraftStatus("status").notNull().default("draft"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("student_drafts_school_admin_active_key")
      .on(table.schoolId, table.adminAccountId)
      .where(sql`status = 'draft'`),
    index("student_drafts_expires_idx").on(table.expiresAt),
  ],
)

export const studentPromotionBatches = pgTable(
  "student_promotion_batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    sourceAcademicYearId: uuid("source_academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    destinationAcademicYearId: uuid("destination_academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    status: studentPromotionBatchStatus("status").notNull().default("preparing"),
    executeIdempotencyKey: text("execute_idempotency_key"),
    executedByAdminId: uuid("executed_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    executedAt: timestamp("executed_at", { withTimezone: true }),
    failureMessage: text("failure_message"),
    totalStudents: integer("total_students").notNull().default(0),
    countPromoted: integer("count_promoted").notNull().default(0),
    countRetained: integer("count_retained").notNull().default(0),
    countCompleted: integer("count_completed").notNull().default(0),
    countLeaving: integer("count_leaving").notNull().default(0),
    countPending: integer("count_pending").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("student_promotion_batches_preparing_pair_key")
      .on(table.schoolId, table.sourceAcademicYearId, table.destinationAcademicYearId)
      .where(sql`status = 'preparing'`),
    uniqueIndex("student_promotion_batches_idempotency_key")
      .on(table.schoolId, table.executeIdempotencyKey)
      .where(sql`execute_idempotency_key IS NOT NULL`),
    index("student_promotion_batches_school_status_idx").on(table.schoolId, table.status, table.executedAt),
  ],
)

export const studentPromotionItems = pgTable(
  "student_promotion_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => studentPromotionBatches.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    sourceEnrollmentId: uuid("source_enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "restrict" }),
    decision: studentPromotionDecision("decision").notNull().default("pending"),
    destinationGradeId: uuid("destination_grade_id").references(() => grades.id, { onDelete: "set null" }),
    destinationSectionId: uuid("destination_section_id").references(() => sections.id, { onDelete: "set null" }),
    destinationRollNumber: text("destination_roll_number"),
    reason: text("reason"),
    itemStatus: studentPromotionItemStatus("item_status").notNull().default("pending"),
    validationErrors: jsonb("validation_errors"),
    destinationEnrollmentId: uuid("destination_enrollment_id").references(() => studentEnrollments.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("student_promotion_items_batch_student_key").on(table.batchId, table.studentId),
    index("student_promotion_items_batch_status_idx").on(table.batchId, table.itemStatus, table.decision),
  ],
)

export const schoolAdminAuditLogs = pgTable(
  "school_admin_audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id),
    actorAdminId: uuid("actor_admin_id").references(() => schoolAdminAccounts.id),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    beforeData: jsonb("before_data"),
    afterData: jsonb("after_data"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    correlationId: text("correlation_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("school_admin_audit_logs_school_idx").on(table.schoolId, table.createdAt),
  ],
)

export const storageUploads = pgTable(
  "storage_uploads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").references(() => schools.id),
    tenantId: uuid("tenant_id").references(() => tenants.id),
    purpose: storageUploadPurpose("purpose").notNull(),
    objectKey: text("object_key").notNull(),
    contentType: text("content_type").notNull(),
    contentLength: integer("content_length").notNull(),
    status: storageUploadStatus("status").notNull().default("pending"),
    multipartUploadId: text("multipart_upload_id"),
    actorKind: actorKind("actor_kind").notNull(),
    actorId: uuid("actor_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("storage_uploads_object_key").on(table.objectKey),
    index("storage_uploads_school_idx").on(table.schoolId, table.status),
  ],
)

export const emailJobs = pgTable(
  "email_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    priority: emailJobPriority("priority").notNull(),
    jobType: text("job_type").notNull(),
    status: emailJobStatus("status").notNull().default("queued"),
    idempotencyKey: text("idempotency_key").notNull(),
    schoolId: uuid("school_id").references(() => schools.id),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull(),
    payload: jsonb("payload").notNull(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    lastError: text("last_error"),
    correlationId: text("correlation_id"),
    provider: text("provider"),
    providerMessageId: text("provider_message_id"),
    sender: text("sender"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    availableAt: timestamp("available_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("email_jobs_idempotency_key").on(table.idempotencyKey),
    index("email_jobs_status_idx").on(table.status, table.priority),
    index("email_jobs_provider_message_id_idx").on(table.providerMessageId),
  ],
)

export const emailWebhookEvents = pgTable(
  "email_webhook_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    eventType: text("event_type").notNull(),
    providerMessageId: text("provider_message_id"),
    emailJobId: uuid("email_job_id").references(() => emailJobs.id),
    processError: text("process_error"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("email_webhook_events_provider_event_id").on(table.provider, table.eventId)],
)

export const emailJobAttempts = pgTable(
  "email_job_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => emailJobs.id),
    error: text("error"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [index("email_job_attempts_job_idx").on(table.jobId)],
)

export const adminEmailSenders = pgTable(
  "admin_email_senders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    displayName: text("display_name").notNull(),
    emailAddress: text("email_address").notNull(),
    domain: text("domain").notNull(),
    replyTo: text("reply_to"),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    verificationStatus: adminEmailSenderVerificationStatus("verification_status")
      .notNull()
      .default("unknown"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => platformAdminUsers.id),
    updatedBy: uuid("updated_by").references(() => platformAdminUsers.id),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("admin_email_senders_active_idx").on(table.isActive, table.archivedAt),
    index("admin_email_senders_email_idx").on(table.emailAddress),
  ],
)

export const adminComposedEmails = pgTable(
  "admin_composed_emails",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => adminEmailSenders.id),
    fromDisplayName: text("from_display_name").notNull(),
    fromAddress: text("from_address").notNull(),
    toAddresses: jsonb("to_addresses").$type<string[]>().notNull(),
    ccAddresses: jsonb("cc_addresses").$type<string[]>().notNull().default([]),
    bccAddresses: jsonb("bcc_addresses").$type<string[]>().notNull().default([]),
    replyTo: text("reply_to"),
    subject: text("subject").notNull(),
    htmlBody: text("html_body").notNull(),
    textBody: text("text_body").notNull(),
    status: adminComposedEmailStatus("status").notNull().default("queued"),
    emailJobId: uuid("email_job_id").references(() => emailJobs.id),
    resendEmailId: text("resend_email_id"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => platformAdminUsers.id),
    queuedAt: timestamp("queued_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("admin_composed_emails_created_at_idx").on(table.createdAt),
    index("admin_composed_emails_created_by_idx").on(table.createdBy),
    index("admin_composed_emails_sender_idx").on(table.senderId),
    index("admin_composed_emails_job_idx").on(table.emailJobId),
    index("admin_composed_emails_status_idx").on(table.status),
  ],
)

export const adminEmailDrafts = pgTable(
  "admin_email_drafts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    senderId: uuid("sender_id").references(() => adminEmailSenders.id),
    toAddresses: jsonb("to_addresses").$type<string[]>().notNull().default([]),
    ccAddresses: jsonb("cc_addresses").$type<string[]>().notNull().default([]),
    bccAddresses: jsonb("bcc_addresses").$type<string[]>().notNull().default([]),
    replyTo: text("reply_to"),
    subject: text("subject").notNull().default(""),
    htmlBody: text("html_body").notNull().default(""),
    textBody: text("text_body").notNull().default(""),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => platformAdminUsers.id),
    ...timestamps,
  },
  (table) => [
    index("admin_email_drafts_created_by_idx").on(table.createdBy),
    index("admin_email_drafts_updated_at_idx").on(table.updatedAt),
  ],
)

export const adminEmailAttachments = pgTable(
  "admin_email_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    composedEmailId: uuid("composed_email_id").references(() => adminComposedEmails.id),
    draftId: uuid("draft_id").references(() => adminEmailDrafts.id, { onDelete: "cascade" }),
    storageUploadId: uuid("storage_upload_id")
      .notNull()
      .references(() => storageUploads.id),
    originalFilename: text("original_filename").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("admin_email_attachments_composed_idx").on(table.composedEmailId),
    index("admin_email_attachments_draft_idx").on(table.draftId),
  ],
)

export const platformTables = {
  platformAdminUsers,
  platformAdminSessions,
  platformAdminPasswordHistory,
  platformAdminAuditLogs,
  platformAdminLoginAttempts,
  platformAdminPasswordResets,
  platformAdminSchoolActionVerifications,
  tenants,
  schools,
  schoolCommercialTerms,
  schoolAdminAccounts,
  schoolAdminSessions,
  schoolAdminPasswordHistory,
  schoolAdminLoginAttempts,
  schoolAdminPasswordResets,
  schoolAdminAuditLogs,
  academicYears,
  schoolShifts,
  schoolWorkingDays,
  schoolCalendarSettings,
  schoolCalendarEntries,
  schoolCalendarDefaultOverrides,
  grades,
  sections,
  subjects,
  schoolGradingSettings,
  gradingScaleBands,
  schoolStudentCounters,
  students,
  studentEnrollments,
  parentProfiles,
  guardianRelationships,
  studentAccounts,
  studentRegistrationDrafts,
  studentPromotionBatches,
  studentPromotionItems,
  storageUploads,
  emailJobs,
  emailWebhookEvents,
  emailJobAttempts,
  adminEmailSenders,
  adminComposedEmails,
  adminEmailDrafts,
  adminEmailAttachments,
  platformIdempotencyKeys,
}
