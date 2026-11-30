CREATE TYPE "public"."chat_conversation_type" AS ENUM('PRIVATE', 'CLASS_GROUP');--> statement-breakpoint
CREATE TYPE "public"."chat_participant_role" AS ENUM('member', 'admin', 'read_only');--> statement-breakpoint
CREATE TYPE "public"."chat_membership_status" AS ENUM('active', 'left', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."chat_conversation_status" AS ENUM('active', 'archived');--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD COLUMN "conversation_type" "chat_conversation_type";--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD COLUMN "student_id" uuid;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD COLUMN "parent_account_id" uuid;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD COLUMN "academic_year_id" uuid;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD COLUMN "grade_id" uuid;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD COLUMN "section_id" uuid;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD COLUMN "status" "chat_conversation_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD COLUMN "messaging_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "chat_conversation_participants" ADD COLUMN "participant_role" "chat_participant_role" DEFAULT 'member' NOT NULL;--> statement-breakpoint
ALTER TABLE "chat_conversation_participants" ADD COLUMN "membership_status" "chat_membership_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "chat_conversation_participants" ADD COLUMN "left_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chat_conversation_participants" ADD COLUMN "last_read_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_parent_account_id_parent_accounts_id_fk" FOREIGN KEY ("parent_account_id") REFERENCES "public"."parent_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_grade_id_grades_id_fk" FOREIGN KEY ("grade_id") REFERENCES "public"."grades"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "chat_conversations_private_unique" ON "chat_conversations" ("school_id","student_id","parent_account_id") WHERE "conversation_type" = 'PRIVATE' AND "student_id" IS NOT NULL AND "parent_account_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "chat_conversations_group_unique" ON "chat_conversations" ("school_id","academic_year_id","grade_id","section_id") WHERE "conversation_type" = 'CLASS_GROUP';--> statement-breakpoint
CREATE INDEX "chat_conversations_group_scope_idx" ON "chat_conversations" ("school_id","academic_year_id","grade_id","section_id");--> statement-breakpoint
CREATE INDEX "chat_participants_conversation_status_idx" ON "chat_conversation_participants" ("conversation_id","membership_status");--> statement-breakpoint
CREATE INDEX "chat_participants_last_read_idx" ON "chat_conversation_participants" ("school_id","recipient_kind","recipient_id","last_read_at");