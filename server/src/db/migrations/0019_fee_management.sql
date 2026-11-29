CREATE TYPE "fee_head_status" AS ENUM ('active', 'inactive', 'archived');
--> statement-breakpoint
CREATE TYPE "fee_head_category" AS ENUM ('tuition', 'transport', 'uniform', 'books', 'examination', 'laboratory', 'admission', 'activity', 'other');
--> statement-breakpoint
CREATE TYPE "fee_recurrence" AS ENUM ('one_time', 'recurring');
--> statement-breakpoint
CREATE TYPE "fee_structure_status" AS ENUM ('active', 'inactive', 'archived');
--> statement-breakpoint
CREATE TYPE "fee_structure_payment_mode" AS ENUM ('one_time', 'installments');
--> statement-breakpoint
CREATE TYPE "student_fee_assignment_status" AS ENUM ('active', 'cancelled', 'archived');
--> statement-breakpoint
CREATE TYPE "fee_concession_type" AS ENUM ('fixed', 'percentage', 'waiver');
--> statement-breakpoint
CREATE TYPE "fee_concession_status" AS ENUM ('active', 'revoked');
--> statement-breakpoint
CREATE TYPE "fee_ledger_event_type" AS ENUM ('assignment', 'installment', 'concession', 'payment', 'allocation', 'refund', 'adjustment', 'late_fee', 'waiver');
--> statement-breakpoint
CREATE TYPE "fee_payment_method" AS ENUM ('cash', 'cheque', 'bank_transfer', 'other_offline', 'online');
--> statement-breakpoint
CREATE TYPE "fee_payment_status" AS ENUM ('initiated', 'pending', 'success', 'failed', 'cancelled', 'refunded', 'partially_refunded');
--> statement-breakpoint
CREATE TYPE "fee_payment_provider" AS ENUM ('paytm', 'phonepe', 'cashfree');
--> statement-breakpoint
CREATE TYPE "fee_provider_config_status" AS ENUM ('not_configured', 'configured', 'verification_pending', 'verified', 'verification_failed', 'active', 'inactive');
--> statement-breakpoint
CREATE TYPE "fee_installment_obligation_status" AS ENUM ('unpaid', 'partially_paid', 'paid', 'overdue', 'waived');
--> statement-breakpoint
CREATE TABLE "fee_heads" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "code" text NOT NULL,
  "description" text,
  "category" "fee_head_category" DEFAULT 'other' NOT NULL,
  "default_mandatory" boolean DEFAULT true NOT NULL,
  "default_recurrence" "fee_recurrence" DEFAULT 'recurring' NOT NULL,
  "status" "fee_head_status" DEFAULT 'active' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_heads_school_code_key" ON "fee_heads" ("school_id", "code");
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_heads_school_name_key" ON "fee_heads" ("school_id", "name");
--> statement-breakpoint
CREATE INDEX "fee_heads_school_status_idx" ON "fee_heads" ("school_id", "status");
--> statement-breakpoint
CREATE TABLE "fee_structures" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "grade_id" uuid NOT NULL REFERENCES "grades"("id") ON DELETE cascade,
  "section_id" uuid NOT NULL REFERENCES "sections"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "description" text,
  "effective_date" date,
  "payment_mode" "fee_structure_payment_mode" DEFAULT 'one_time' NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "status" "fee_structure_status" DEFAULT 'active' NOT NULL,
  "late_fee_policy" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_structures_scope_version_key" ON "fee_structures" ("school_id", "academic_year_id", "grade_id", "section_id", "version");
--> statement-breakpoint
CREATE INDEX "fee_structures_scope_idx" ON "fee_structures" ("school_id", "academic_year_id", "grade_id", "section_id");
--> statement-breakpoint
CREATE TABLE "fee_structure_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "structure_id" uuid NOT NULL REFERENCES "fee_structures"("id") ON DELETE cascade,
  "fee_head_id" uuid NOT NULL REFERENCES "fee_heads"("id") ON DELETE restrict,
  "amount_paise" integer NOT NULL,
  "mandatory" boolean DEFAULT true NOT NULL,
  "recurrence" "fee_recurrence" DEFAULT 'recurring' NOT NULL,
  "description" text,
  "display_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_structure_items_structure_head_key" ON "fee_structure_items" ("structure_id", "fee_head_id");
--> statement-breakpoint
CREATE INDEX "fee_structure_items_structure_idx" ON "fee_structure_items" ("school_id", "structure_id");
--> statement-breakpoint
CREATE TABLE "fee_structure_installments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "structure_id" uuid NOT NULL REFERENCES "fee_structures"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "amount_paise" integer NOT NULL,
  "due_date" date NOT NULL,
  "sequence" integer NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_structure_installments_sequence_key" ON "fee_structure_installments" ("structure_id", "sequence");
--> statement-breakpoint
CREATE INDEX "fee_structure_installments_structure_idx" ON "fee_structure_installments" ("school_id", "structure_id");
--> statement-breakpoint
CREATE TABLE "student_fee_assignments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE cascade,
  "student_enrollment_id" uuid NOT NULL REFERENCES "student_enrollments"("id") ON DELETE cascade,
  "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE cascade,
  "grade_id" uuid NOT NULL REFERENCES "grades"("id") ON DELETE cascade,
  "section_id" uuid NOT NULL REFERENCES "sections"("id") ON DELETE cascade,
  "structure_id" uuid NOT NULL REFERENCES "fee_structures"("id") ON DELETE restrict,
  "structure_version" integer NOT NULL,
  "structure_name" text NOT NULL,
  "payment_mode" "fee_structure_payment_mode" NOT NULL,
  "assigned_total_paise" integer NOT NULL,
  "concession_total_paise" integer DEFAULT 0 NOT NULL,
  "payable_total_paise" integer NOT NULL,
  "paid_total_paise" integer DEFAULT 0 NOT NULL,
  "status" "student_fee_assignment_status" DEFAULT 'active' NOT NULL,
  "assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
  "assigned_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "student_fee_assignments_enrollment_idx" ON "student_fee_assignments" ("school_id", "student_enrollment_id");
--> statement-breakpoint
CREATE INDEX "student_fee_assignments_student_year_idx" ON "student_fee_assignments" ("school_id", "student_id", "academic_year_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "student_fee_assignments_active_enrollment_key" ON "student_fee_assignments" ("school_id", "student_enrollment_id") WHERE status = 'active';
--> statement-breakpoint
CREATE TABLE "student_fee_assignment_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "assignment_id" uuid NOT NULL REFERENCES "student_fee_assignments"("id") ON DELETE cascade,
  "fee_head_id" uuid REFERENCES "fee_heads"("id") ON DELETE set null,
  "fee_head_code" text NOT NULL,
  "fee_head_name" text NOT NULL,
  "amount_paise" integer NOT NULL,
  "mandatory" boolean NOT NULL,
  "recurrence" "fee_recurrence" NOT NULL,
  "opted_in" boolean DEFAULT true NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "student_fee_assignment_items_assignment_idx" ON "student_fee_assignment_items" ("school_id", "assignment_id");
--> statement-breakpoint
CREATE TABLE "student_fee_installment_obligations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "assignment_id" uuid NOT NULL REFERENCES "student_fee_assignments"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "sequence" integer NOT NULL,
  "due_date" date NOT NULL,
  "amount_paise" integer NOT NULL,
  "paid_paise" integer DEFAULT 0 NOT NULL,
  "status" "fee_installment_obligation_status" DEFAULT 'unpaid' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "student_fee_installments_assignment_sequence_key" ON "student_fee_installment_obligations" ("assignment_id", "sequence");
--> statement-breakpoint
CREATE INDEX "student_fee_installments_due_idx" ON "student_fee_installment_obligations" ("school_id", "due_date");
--> statement-breakpoint
CREATE TABLE "student_fee_concessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "assignment_id" uuid NOT NULL REFERENCES "student_fee_assignments"("id") ON DELETE cascade,
  "assignment_item_id" uuid REFERENCES "student_fee_assignment_items"("id") ON DELETE set null,
  "concession_type" "fee_concession_type" NOT NULL,
  "amount_paise" integer,
  "percentage" integer,
  "reason" text NOT NULL,
  "status" "fee_concession_status" DEFAULT 'active' NOT NULL,
  "approved_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "student_fee_concessions_assignment_idx" ON "student_fee_concessions" ("school_id", "assignment_id");
--> statement-breakpoint
CREATE TABLE "fee_ledger_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE cascade,
  "assignment_id" uuid REFERENCES "student_fee_assignments"("id") ON DELETE set null,
  "event_type" "fee_ledger_event_type" NOT NULL,
  "amount_paise" integer NOT NULL,
  "description" text,
  "reference_type" text,
  "reference_id" uuid,
  "metadata" jsonb,
  "recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
  "recorded_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "fee_ledger_student_idx" ON "fee_ledger_entries" ("school_id", "student_id", "recorded_at");
--> statement-breakpoint
CREATE INDEX "fee_ledger_assignment_idx" ON "fee_ledger_entries" ("school_id", "assignment_id");
--> statement-breakpoint
CREATE TABLE "school_fee_receipt_counters" (
  "school_id" uuid PRIMARY KEY REFERENCES "schools"("id") ON DELETE cascade,
  "next_number" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fee_payments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE cascade,
  "assignment_id" uuid REFERENCES "student_fee_assignments"("id") ON DELETE set null,
  "payer_parent_id" uuid REFERENCES "parent_profiles"("id") ON DELETE set null,
  "amount_paise" integer NOT NULL,
  "payment_method" "fee_payment_method" NOT NULL,
  "provider" "fee_payment_provider",
  "status" "fee_payment_status" DEFAULT 'initiated' NOT NULL,
  "internal_order_id" text NOT NULL,
  "provider_order_id" text,
  "provider_transaction_id" text,
  "payment_reference" text,
  "payment_date" timestamp with time zone,
  "idempotency_key" text,
  "remarks" text,
  "metadata" jsonb,
  "recorded_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_payments_school_internal_order_key" ON "fee_payments" ("school_id", "internal_order_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_payments_idempotency_key" ON "fee_payments" ("school_id", "idempotency_key");
--> statement-breakpoint
CREATE INDEX "fee_payments_status_idx" ON "fee_payments" ("school_id", "status", "created_at");
--> statement-breakpoint
CREATE INDEX "fee_payments_provider_txn_idx" ON "fee_payments" ("school_id", "provider", "provider_transaction_id");
--> statement-breakpoint
CREATE TABLE "fee_payment_allocations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "payment_id" uuid NOT NULL REFERENCES "fee_payments"("id") ON DELETE cascade,
  "assignment_id" uuid NOT NULL REFERENCES "student_fee_assignments"("id") ON DELETE cascade,
  "installment_obligation_id" uuid REFERENCES "student_fee_installment_obligations"("id") ON DELETE set null,
  "amount_paise" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_payment_allocations_payment_installment_key" ON "fee_payment_allocations" ("payment_id", "installment_obligation_id");
--> statement-breakpoint
CREATE INDEX "fee_payment_allocations_assignment_idx" ON "fee_payment_allocations" ("school_id", "assignment_id");
--> statement-breakpoint
CREATE TABLE "fee_receipts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "payment_id" uuid NOT NULL REFERENCES "fee_payments"("id") ON DELETE restrict,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE cascade,
  "assignment_id" uuid REFERENCES "student_fee_assignments"("id") ON DELETE set null,
  "receipt_number" text NOT NULL,
  "amount_paise" integer NOT NULL,
  "snapshot" jsonb NOT NULL,
  "generated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "generated_by_admin_id" uuid REFERENCES "school_admin_accounts"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_receipts_school_number_key" ON "fee_receipts" ("school_id", "receipt_number");
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_receipts_payment_key" ON "fee_receipts" ("payment_id");
--> statement-breakpoint
CREATE TABLE "fee_payment_provider_configs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_id" uuid NOT NULL REFERENCES "schools"("id") ON DELETE cascade,
  "provider" "fee_payment_provider" NOT NULL,
  "environment" text DEFAULT 'staging' NOT NULL,
  "merchant_id" text,
  "encrypted_secrets" jsonb,
  "settings" jsonb,
  "status" "fee_provider_config_status" DEFAULT 'not_configured' NOT NULL,
  "last_verified_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "fee_payment_provider_configs_school_provider_key" ON "fee_payment_provider_configs" ("school_id", "provider");