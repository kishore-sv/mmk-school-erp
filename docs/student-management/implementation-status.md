# Student management - implementation status

## Scope (this milestone)

- **Implemented:** Student directory (table + grid), Add Student sheet with server drafts, student profile, portal account provisioning foundation, direct admin student creation (no admissions workflow).
- **Implemented (promotion):** Single Promotion page (`/student-management/promotion`), batch workflow, overview cards, server-side filters, bulk actions, section/roll suggestions, preview, transactional execution, history tab, academic history on student profile.
- **Not implemented:** Enrollment management page, admissions portal, student portal login UI, examination-linked result column, full integration test matrix for promotion, combobox-heavy polish.

## Data model

Migration `0008_student_management.sql`:

| Table | Role |
| --- | --- |
| `students` | Permanent identity (`student_number`, names, DOB, address, optional sensitive caste fields, photo key). |
| `student_enrollments` | Year-specific grade, section, roll number. Unique roll per section/year. |
| `parent_profiles` | Guardian identity; link by verified phone within school. |
| `guardian_relationships` | Student ↔ parent links. |
| `student_accounts` | Portal login: username = roll number (per school), Argon2id hash, `must_change_password`. |
| `student_registration_drafts` | Server drafts per admin, 14-day TTL. |
| `school_student_counters` | `S-000001` style numbers. |

## Portal credentials

- **Username:** active enrollment roll number (unique per school on `student_accounts`).
- **Initial password:** DOB as `DDMMYYYY` (e.g. `2012-08-15` → `15082012`).
- **Storage:** hash only; never returned in APIs or audits after creation.
- **First login:** `must_change_password = true` (portal auth not built yet).

See `student-portal-account-management.md`.

## APIs (`/v1/school`)

| Method | Path |
| --- | --- |
| GET | `/students` - directory (search, filters, pagination) |
| POST | `/students` |
| GET | `/students/:id` |
| PATCH | `/students/:id` |
| POST | `/students/:id/archive` |
| GET | `/students/drafts/current` |
| PATCH | `/students/drafts/:id` |
| DELETE | `/students/drafts/:id` |
| POST | `/students/photo-uploads` (+ parts, complete, abort) |
| POST | `/students/:id/portal-account` |
| PATCH | `/students/:id/portal-account` |
| POST | `/students/:id/portal-account/reset` |

## UI routes

- `/student-management` → redirects to directory
- `/student-management/directory`
- `/student-management/directory/[studentId]`
- `/student-management/promotion` - academic year promotion workflow
- `/student-management/enrollment` - future feature message (unchanged)

## Tests run

- `bun test src/features/school/students/student-credentials.test.ts` - pass
- `bun test src/features/school/students/promotion.progression.test.ts` - pass

Integration tests for full create/directory flow: add under `students.test.ts` when CI DB is available.

## Limitations

- Roll number double-booking and portal username collision surface as DB unique errors.
- Student portal sign-in and forced password change UI are not implemented.
- Parent portal activation is not created from guardian phone entry alone.
- Directory uses Sonner toasts (existing school-admin pattern); shadcn toast migration not done.