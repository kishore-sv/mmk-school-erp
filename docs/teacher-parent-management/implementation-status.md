# Teacher & Parent Management - Implementation Status

## Summary

Teacher Management (renamed from Staff Management) and Parent Management are implemented for School Admin with backend APIs, migration `0009_teacher_parent_management.sql`, directory/table/grid UIs, side sheets, profiles, departments, drafts, photo uploads, portal account provisioning, and audit logging.

## Routes (school-admin)

| Route | UI |
|-------|-----|
| `/teacher-management` | Redirects to directory |
| `/teacher-management/directory` | Teacher directory |
| `/teacher-management/directory/[id]` | Teacher profile |
| `/teacher-management/departments` | Departments |
| `/parent-management` | Redirects to directory |
| `/parent-management/directory` | Parent directory |
| `/parent-management/directory/[id]` | Parent profile |

Legacy `/staff-management/*` redirects to `/teacher-management/*` (see `school-admin/next.config.ts`).

## Database

### New / extended tables

- `school_departments`, `staff_profiles`, `staff_registration_drafts`, `staff_accounts`
- `teacher_subject_assignments`, `teacher_section_assignments` (historical rows archived, not deleted)
- `parent_registration_drafts`, `parent_accounts`
- `school_staff_counters`, `school_parent_counters`
- `parent_profiles` extended: `parent_number`, name parts, DOB, gender, photo, `status`
- `guardian_relationship_type` + `grandparent`
- Storage purposes: `teacher_photo`, `parent_photo`

**Note:** Employment records use table name `staff_profiles` for future non-teaching staff; user-facing copy is **Teacher**.

## API (`/api/v1/school`)

- **Departments:** `GET/POST /departments`, `PATCH /departments/:id`, `POST .../archive`
- **Teachers:** `GET/POST /teachers`, drafts, photo uploads, `GET/PATCH /teachers/:id`, archive, portal account
- **Parents:** `GET/POST /parents`, drafts, photo uploads, `GET/PATCH /parents/:id`, archive, `GET /parents/student-search`, link PATCH/DELETE, portal account

## Portal accounts (foundation only)

| Role | Login | Initial password | Delivery |
|------|-------|------------------|----------|
| Teacher | Work email (normalized) | Random secure temp | **Not implemented** - `DEV_CREDENTIAL_LOGGING=true` + non-production only |
| Parent | Normalized mobile (E.164) | Random secure temp | **Not implemented** (SMS/WhatsApp future) |
| Student | Roll number | DOB DDMMYYYY | Existing student flow |

- Passwords hashed (Argon2id family); `must_change_password = true` on provision/reset
- Plaintext never returned to API clients or audit logs
- Teacher/parent **portal login endpoints** not built in this milestone

## Permissions

Uses existing school-admin session + tenant host resolution (same as Student Management). Fine-grained RBAC modules for teacher/parent not split yet.

## Tests

- `server/src/lib/portal-temp-password.test.ts`
- `server/src/lib/phone-normalize.test.ts`
- `server/src/features/school/teachers/teacher-credentials.test.ts`
- `server/src/features/school/parents/parent-credentials.test.ts`

Run: `cd server && NODE_ENV=test bun test` (targeted files above pass).

## Known limitations

- No full Teacher Portal or Parent Portal UI or login flows
- No email, SMS, or WhatsApp credential delivery
- Parent profile: add student link after create uses search in create sheet; profile “Add student” sheet optional follow-up
- Parent profile: full **Edit parent** sheet (profile has edit relationship / unlink; archive; portal actions)
- Teacher assignment history visible on profile; edits go through edit teacher sheet
- Landing site marketing still references `staff-management` slug in some pages (product marketing only)

## Related docs

- `docs/teacher-management/` - directory, creation, profile, departments (stubs linked from module docs)
- `docs/parent-management/` - directory, creation, profile, relationships, portal (stubs)
- `docs/student-management/parent-guardian-relationships.md` - guardian links from student create remain supported