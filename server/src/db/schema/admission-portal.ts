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

import { academicYears, schoolAdminAccounts, schools, storageUploads } from "./platform"
import { admissionApplicantAccounts, admissionApplications } from "./admissions"

export const admissionCycleStatus = pgEnum("admission_cycle_status", ["draft", "open", "closed"])

export const admissionEnquiryStatus = pgEnum("admission_enquiry_status", [
  "open",
  "in_progress",
  "waiting_for_parent",
  "resolved",
])

export const admissionEnquiryChannel = pgEnum("admission_enquiry_channel", ["parent_query", "public_contact"])

export const admissionCycles = pgTable(
  "admission_cycles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    status: admissionCycleStatus("status").notNull().default("draft"),
    opensOn: date("opens_on"),
    closesOn: date("closes_on"),
    applicationFeeEnabled: boolean("application_fee_enabled").notNull().default(false),
    defaultApplicationFeePaise: integer("default_application_fee_paise"),
    gradeFeeOverrides: jsonb("grade_fee_overrides").notNull().default({}),
    eligibleGradeIds: jsonb("eligible_grade_ids").notNull().default([]),
    defaultCorrectionDeadlineDays: integer("default_correction_deadline_days"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("admission_cycles_school_year").on(table.schoolId, table.academicYearId)],
)

export const admissionPortalSite = pgTable("admission_portal_site", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  draftWebsite: jsonb("draft_website").notNull().default({}),
  publishedWebsite: jsonb("published_website"),
  draftFormConfig: jsonb("draft_form_config").notNull().default({}),
  publishedFormConfig: jsonb("published_form_config"),
  draftSettings: jsonb("draft_settings").notNull().default({}),
  publishedSettings: jsonb("published_settings"),
  publishedFormVersion: integer("published_form_version").notNull().default(0),
  publicationVersion: integer("publication_version").notNull().default(0),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  draftUpdatedAt: timestamp("draft_updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const admissionPortalPublicationHistory = pgTable(
  "admission_portal_publication_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    publicationVersion: integer("publication_version").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    publishedByAdminId: uuid("published_by_admin_id")
      .notNull()
      .references(() => schoolAdminAccounts.id, { onDelete: "restrict" }),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_portal_publication_history_school_idx").on(table.schoolId, table.publishedAt)],
)

export const admissionPortalCustomDomains = pgTable(
  "admission_portal_custom_domains",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    hostname: text("hostname").notNull(),
    verificationToken: text("verification_token"),
    dnsRecordType: text("dns_record_type").notNull().default("TXT"),
    dnsHost: text("dns_host"),
    dnsValue: text("dns_value"),
    verificationStatus: text("verification_status").notNull().default("pending"),
    sslStatus: text("ssl_status").notNull().default("pending_manual"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("admission_portal_custom_domains_hostname").on(table.hostname)],
)

export const admissionApplicantSignupOtps = pgTable(
  "admission_applicant_signup_otps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    otpHash: text("otp_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_applicant_signup_otps_school_email").on(table.schoolId, table.email, table.createdAt)],
)

export const admissionEnquiries = pgTable(
  "admission_enquiries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    applicantAccountId: uuid("applicant_account_id").references(() => admissionApplicantAccounts.id, {
      onDelete: "set null",
    }),
    applicationId: uuid("application_id").references(() => admissionApplications.id, { onDelete: "set null" }),
    channel: admissionEnquiryChannel("channel").notNull().default("parent_query"),
    referenceNumber: text("reference_number").notNull(),
    status: admissionEnquiryStatus("status").notNull().default("open"),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone"),
    subject: text("subject").notNull(),
    followUpOutcome: text("follow_up_outcome"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("admission_enquiries_school_reference").on(table.schoolId, table.referenceNumber),
    index("admission_enquiries_school_channel_status_idx").on(
      table.schoolId,
      table.channel,
      table.status,
      table.updatedAt,
    ),
  ],
)

export const admissionEnquiryStatusHistory = pgTable(
  "admission_enquiry_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    enquiryId: uuid("enquiry_id")
      .notNull()
      .references(() => admissionEnquiries.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    fromStatus: admissionEnquiryStatus("from_status"),
    toStatus: admissionEnquiryStatus("to_status").notNull(),
    actorKind: text("actor_kind").notNull(),
    actorId: uuid("actor_id"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_enquiry_status_history_enquiry_idx").on(table.enquiryId, table.createdAt)],
)

export const admissionEnquiryMessages = pgTable(
  "admission_enquiry_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    enquiryId: uuid("enquiry_id")
      .notNull()
      .references(() => admissionEnquiries.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    authorKind: text("author_kind").notNull(),
    authorId: uuid("author_id"),
    body: text("body").notNull(),
    attachmentUploadId: uuid("attachment_upload_id").references(() => storageUploads.id, {
      onDelete: "set null",
    }),
    isInternal: boolean("is_internal").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_enquiry_messages_enquiry").on(table.enquiryId, table.createdAt)],
)

export const admissionApplicationPayments = pgTable(
  "admission_application_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => admissionApplications.id, { onDelete: "cascade" }),
    applicantAccountId: uuid("applicant_account_id")
      .notNull()
      .references(() => admissionApplicantAccounts.id, { onDelete: "cascade" }),
    amountPaise: integer("amount_paise").notNull(),
    status: text("status").notNull().default("initiated"),
    provider: text("provider").notNull().default("paytm"),
    internalOrderId: text("internal_order_id").notNull(),
    providerOrderId: text("provider_order_id"),
    idempotencyKey: text("idempotency_key"),
    metadata: jsonb("metadata"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("admission_application_payments_internal_order").on(table.schoolId, table.internalOrderId),
    uniqueIndex("admission_application_payments_idempotency").on(table.schoolId, table.idempotencyKey),
  ],
)

export const admissionPortalMedia = pgTable(
  "admission_portal_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    storageUploadId: uuid("storage_upload_id")
      .notNull()
      .references(() => storageUploads.id, { onDelete: "restrict" }),
    category: text("category").notNull().default(""),
    caption: text("caption").notNull().default(""),
    altText: text("alt_text").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    visible: boolean("visible").notNull().default(true),
    mediaKind: text("media_kind").notNull().default("image"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_portal_media_school_idx").on(table.schoolId, table.archivedAt, table.sortOrder)],
)

export const admissionPortalFacilities = pgTable(
  "admission_portal_facilities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    imageStorageKey: text("image_storage_key"),
    sortOrder: integer("sort_order").notNull().default(0),
    visible: boolean("visible").notNull().default(true),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_portal_facilities_school_idx").on(table.schoolId, table.archivedAt, table.sortOrder)],
)

export const admissionPortalAnnouncements = pgTable(
  "admission_portal_announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    imageStorageKey: text("image_storage_key"),
    publishAt: date("publish_at"),
    expiresAt: date("expires_at"),
    published: boolean("published").notNull().default(false),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_portal_announcements_school_idx").on(table.schoolId, table.archivedAt, table.published)],
)

export const admissionPortalTestimonials = pgTable(
  "admission_portal_testimonials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    relationship: text("relationship").notNull().default(""),
    body: text("body").notNull(),
    imageStorageKey: text("image_storage_key"),
    sortOrder: integer("sort_order").notNull().default(0),
    visible: boolean("visible").notNull().default(true),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_portal_testimonials_school_idx").on(table.schoolId, table.archivedAt, table.sortOrder)],
)

export const admissionPortalTables = {
  admissionCycles,
  admissionPortalSite,
  admissionPortalPublicationHistory,
  admissionPortalCustomDomains,
  admissionApplicantSignupOtps,
  admissionEnquiries,
  admissionEnquiryMessages,
  admissionEnquiryStatusHistory,
  admissionApplicationPayments,
  admissionPortalMedia,
  admissionPortalFacilities,
  admissionPortalAnnouncements,
  admissionPortalTestimonials,
}