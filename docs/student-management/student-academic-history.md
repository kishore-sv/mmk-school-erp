# Student academic history

Permanent identity lives on `students`. Year-specific placement lives on `student_enrollments` (one row per student per academic year).

## After promotion

- Source enrollments are preserved; `year_end_outcome` records promoted, retained, completed, or withdrawn.
- Destination enrollments link to the previous row via `previous_enrollment_id`.
- Attendance, exams (when built), and other year-scoped data remain on the original enrollment year.

## Student profile

`GET /students/:id` returns `academicHistory[]` with year, class, section, roll number, and outcome. The active academic year row shows outcome **current** when still enrolled.

## Promotion audit

Batch decisions are stored in `student_promotion_items`; executed batches are listed under Promotion → History (read-only).