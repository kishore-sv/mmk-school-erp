CREATE INDEX "admission_applications_school_year_submitted_idx" ON "admission_applications" USING btree ("school_id","academic_year_id","submitted_at");
--> statement-breakpoint
CREATE INDEX "admission_application_events_school_created_idx" ON "admission_application_events" USING btree ("school_id","created_at");