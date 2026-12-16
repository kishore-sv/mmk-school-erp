ALTER TABLE "examination_document_pdf_settings" ADD COLUMN "show_subject_code" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "examination_hall_ticket_batches" SET "status" = 'outdated', "updated_at" = now() WHERE "status" IN ('pending', 'generating', 'ready', 'published');--> statement-breakpoint
UPDATE "examination_hall_tickets" SET "status" = 'outdated', "updated_at" = now() WHERE "status" IN ('pending', 'generated');
