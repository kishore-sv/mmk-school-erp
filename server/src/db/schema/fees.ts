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
  studentEnrollments,
  students,
} from "./platform"

export const feeHeadStatus = pgEnum("fee_head_status", ["active", "inactive", "archived"])
export const feeHeadCategory = pgEnum("fee_head_category", [
  "tuition",
  "transport",
  "uniform",
  "books",
  "examination",
  "laboratory",
  "admission",
  "activity",
  "other",
])
export const feeRecurrence = pgEnum("fee_recurrence", ["one_time", "recurring"])
export const feeStructureStatus = pgEnum("fee_structure_status", ["active", "inactive", "archived"])
export const feeStructurePaymentMode = pgEnum("fee_structure_payment_mode", ["one_time", "installments"])
export const studentFeeAssignmentStatus = pgEnum("student_fee_assignment_status", [
  "active",
  "cancelled",
  "archived",
])
export const feeConcessionType = pgEnum("fee_concession_type", ["fixed", "percentage", "waiver"])
export const feeConcessionStatus = pgEnum("fee_concession_status", ["active", "revoked"])
export const feeLedgerEventType = pgEnum("fee_ledger_event_type", [
  "assignment",
  "installment",
  "concession",
  "payment",
  "allocation",
  "refund",
  "adjustment",
  "late_fee",
  "waiver",
])
export const feePaymentMethod = pgEnum("fee_payment_method", [
  "cash",
  "cheque",
  "bank_transfer",
  "other_offline",
  "online",
])
export const feePaymentStatus = pgEnum("fee_payment_status", [
  "initiated",
  "pending",
  "success",
  "failed",
  "cancelled",
  "refunded",
  "partially_refunded",
])
export const feePaymentProvider = pgEnum("fee_payment_provider", ["paytm", "phonepe", "cashfree", "razorpay"])
export const feeProviderConfigStatus = pgEnum("fee_provider_config_status", [
  "not_configured",
  "configured",
  "verification_pending",
  "verified",
  "verification_failed",
  "active",
  "inactive",
])
export const feeInstallmentObligationStatus = pgEnum("fee_installment_obligation_status", [
  "unpaid",
  "partially_paid",
  "paid",
  "overdue",
  "waived",
])

export const feeHeads = pgTable(
  "fee_heads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    description: text("description"),
    category: feeHeadCategory("category").notNull().default("other"),
    defaultMandatory: boolean("default_mandatory").notNull().default(true),
    defaultRecurrence: feeRecurrence("default_recurrence").notNull().default("recurring"),
    status: feeHeadStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_heads_school_code_key").on(table.schoolId, table.code),
    uniqueIndex("fee_heads_school_name_key").on(table.schoolId, table.name),
    index("fee_heads_school_status_idx").on(table.schoolId, table.status),
  ],
)

export const feeStructures = pgTable(
  "fee_structures",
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
    description: text("description"),
    effectiveDate: date("effective_date"),
    paymentMode: feeStructurePaymentMode("payment_mode").notNull().default("one_time"),
    version: integer("version").notNull().default(1),
    status: feeStructureStatus("status").notNull().default("active"),
    lateFeePolicy: jsonb("late_fee_policy"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_structures_scope_version_key").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.sectionId,
      table.version,
    ),
    index("fee_structures_scope_idx").on(
      table.schoolId,
      table.academicYearId,
      table.gradeId,
      table.sectionId,
    ),
  ],
)

export const feeStructureItems = pgTable(
  "fee_structure_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    structureId: uuid("structure_id")
      .notNull()
      .references(() => feeStructures.id, { onDelete: "cascade" }),
    feeHeadId: uuid("fee_head_id")
      .notNull()
      .references(() => feeHeads.id, { onDelete: "restrict" }),
    amountPaise: integer("amount_paise").notNull(),
    mandatory: boolean("mandatory").notNull().default(true),
    recurrence: feeRecurrence("recurrence").notNull().default("recurring"),
    description: text("description"),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_structure_items_structure_head_key").on(table.structureId, table.feeHeadId),
    index("fee_structure_items_structure_idx").on(table.schoolId, table.structureId),
  ],
)

export const feeStructureInstallments = pgTable(
  "fee_structure_installments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    structureId: uuid("structure_id")
      .notNull()
      .references(() => feeStructures.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    dueDate: date("due_date").notNull(),
    sequence: integer("sequence").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_structure_installments_sequence_key").on(table.structureId, table.sequence),
    index("fee_structure_installments_structure_idx").on(table.schoolId, table.structureId),
  ],
)

export const studentFeeAssignments = pgTable(
  "student_fee_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    studentEnrollmentId: uuid("student_enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "cascade" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "cascade" }),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    structureId: uuid("structure_id")
      .notNull()
      .references(() => feeStructures.id, { onDelete: "restrict" }),
    structureVersion: integer("structure_version").notNull(),
    structureName: text("structure_name").notNull(),
    paymentMode: feeStructurePaymentMode("payment_mode").notNull(),
    assignedTotalPaise: integer("assigned_total_paise").notNull(),
    concessionTotalPaise: integer("concession_total_paise").notNull().default(0),
    payableTotalPaise: integer("payable_total_paise").notNull(),
    paidTotalPaise: integer("paid_total_paise").notNull().default(0),
    status: studentFeeAssignmentStatus("status").notNull().default("active"),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    assignedByAdminId: uuid("assigned_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("student_fee_assignments_enrollment_idx").on(table.schoolId, table.studentEnrollmentId),
    index("student_fee_assignments_student_year_idx").on(
      table.schoolId,
      table.studentId,
      table.academicYearId,
    ),
  ],
)

export const studentFeeAssignmentItems = pgTable(
  "student_fee_assignment_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => studentFeeAssignments.id, { onDelete: "cascade" }),
    feeHeadId: uuid("fee_head_id").references(() => feeHeads.id, { onDelete: "set null" }),
    feeHeadCode: text("fee_head_code").notNull(),
    feeHeadName: text("fee_head_name").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    mandatory: boolean("mandatory").notNull(),
    recurrence: feeRecurrence("recurrence").notNull(),
    optedIn: boolean("opted_in").notNull().default(true),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("student_fee_assignment_items_assignment_idx").on(table.schoolId, table.assignmentId)],
)

export const studentFeeInstallmentObligations = pgTable(
  "student_fee_installment_obligations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => studentFeeAssignments.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sequence: integer("sequence").notNull(),
    dueDate: date("due_date").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    paidPaise: integer("paid_paise").notNull().default(0),
    status: feeInstallmentObligationStatus("status").notNull().default("unpaid"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("student_fee_installments_assignment_sequence_key").on(table.assignmentId, table.sequence),
    index("student_fee_installments_due_idx").on(table.schoolId, table.dueDate),
  ],
)

export const studentFeeConcessions = pgTable(
  "student_fee_concessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => studentFeeAssignments.id, { onDelete: "cascade" }),
    assignmentItemId: uuid("assignment_item_id").references(() => studentFeeAssignmentItems.id, {
      onDelete: "set null",
    }),
    concessionType: feeConcessionType("concession_type").notNull(),
    amountPaise: integer("amount_paise"),
    percentage: integer("percentage"),
    reason: text("reason").notNull(),
    status: feeConcessionStatus("status").notNull().default("active"),
    approvedByAdminId: uuid("approved_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdByAdminId: uuid("created_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("student_fee_concessions_assignment_idx").on(table.schoolId, table.assignmentId)],
)

export const feeLedgerEntries = pgTable(
  "fee_ledger_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id").references(() => studentFeeAssignments.id, { onDelete: "set null" }),
    eventType: feeLedgerEventType("event_type").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    description: text("description"),
    referenceType: text("reference_type"),
    referenceId: uuid("reference_id"),
    metadata: jsonb("metadata"),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    recordedByAdminId: uuid("recorded_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("fee_ledger_student_idx").on(table.schoolId, table.studentId, table.recordedAt),
    index("fee_ledger_assignment_idx").on(table.schoolId, table.assignmentId),
  ],
)

export const schoolFeeReceiptCounters = pgTable("school_fee_receipt_counters", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  nextNumber: integer("next_number").notNull().default(1),
})

export const feePayments = pgTable(
  "fee_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id").references(() => studentFeeAssignments.id, { onDelete: "set null" }),
    payerParentId: uuid("payer_parent_id").references(() => parentProfiles.id, { onDelete: "set null" }),
    amountPaise: integer("amount_paise").notNull(),
    paymentMethod: feePaymentMethod("payment_method").notNull(),
    provider: feePaymentProvider("provider"),
    status: feePaymentStatus("status").notNull().default("initiated"),
    internalOrderId: text("internal_order_id").notNull(),
    providerOrderId: text("provider_order_id"),
    providerTransactionId: text("provider_transaction_id"),
    paymentReference: text("payment_reference"),
    paymentDate: timestamp("payment_date", { withTimezone: true }),
    idempotencyKey: text("idempotency_key"),
    remarks: text("remarks"),
    metadata: jsonb("metadata"),
    recordedByAdminId: uuid("recorded_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_payments_school_internal_order_key").on(table.schoolId, table.internalOrderId),
    uniqueIndex("fee_payments_idempotency_key").on(table.schoolId, table.idempotencyKey),
    index("fee_payments_status_idx").on(table.schoolId, table.status, table.createdAt),
    index("fee_payments_provider_txn_idx").on(table.schoolId, table.provider, table.providerTransactionId),
  ],
)

export const feePaymentAllocations = pgTable(
  "fee_payment_allocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => feePayments.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => studentFeeAssignments.id, { onDelete: "cascade" }),
    installmentObligationId: uuid("installment_obligation_id").references(
      () => studentFeeInstallmentObligations.id,
      { onDelete: "set null" },
    ),
    amountPaise: integer("amount_paise").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_payment_allocations_payment_installment_key").on(
      table.paymentId,
      table.installmentObligationId,
    ),
    index("fee_payment_allocations_assignment_idx").on(table.schoolId, table.assignmentId),
  ],
)

export const feeReceipts = pgTable(
  "fee_receipts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => feePayments.id, { onDelete: "restrict" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id").references(() => studentFeeAssignments.id, { onDelete: "set null" }),
    receiptNumber: text("receipt_number").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
    generatedByAdminId: uuid("generated_by_admin_id").references(() => schoolAdminAccounts.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("fee_receipts_school_number_key").on(table.schoolId, table.receiptNumber),
    uniqueIndex("fee_receipts_payment_key").on(table.paymentId),
  ],
)

export const feePaymentProviderConfigs = pgTable(
  "fee_payment_provider_configs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    provider: feePaymentProvider("provider").notNull(),
    environment: text("environment").notNull().default("staging"),
    merchantId: text("merchant_id"),
    encryptedSecrets: jsonb("encrypted_secrets"),
    settings: jsonb("settings"),
    status: feeProviderConfigStatus("status").notNull().default("not_configured"),
    lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("fee_payment_provider_configs_school_provider_key").on(table.schoolId, table.provider)],
)

export const paymentWebhookEvents = pgTable(
  "payment_webhook_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerEventId: text("provider_event_id").notNull(),
    eventType: text("event_type"),
    internalPaymentId: uuid("internal_payment_id"),
    payload: jsonb("payload"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("payment_webhook_events_provider_event_key").on(table.provider, table.providerEventId),
    index("payment_webhook_events_school_created_idx").on(table.schoolId, table.createdAt),
  ],
)