# Student promotion

School admins progress students from one academic year to the next inside **Student Management → Promotion** (`/student-management/promotion`).

## Workflow

1. Select **from** and **to** academic years (must differ; destination may be **draft**, **upcoming**, or **active**; not archived or completed).
2. The server opens or resumes a **preparing** batch for that pair and loads students with active source-year enrollments.
3. Each row gets a suggested decision from grade `displayOrder` (next active grade, or **completed** on the final grade).
4. Admin edits decisions, destination class/section, and roll numbers; bulk actions and automatic section/roll suggestions are available.
5. **Preview** validates all rows; execution is blocked while decisions are pending or validation errors exist.
6. **Execute** creates destination enrollments (promoted/retained), sets `year_end_outcome` on source enrollments, and handles completed/leaving outcomes without duplicating students.

## Promotion decisions

| Decision | Effect |
| --- | --- |
| Promoted | New enrollment in destination year (next or chosen class) |
| Retained | New enrollment in same class (section may change) |
| Completed | Source enrollment marked `completed`; no destination enrollment |
| Leaving school | Source enrollment `withdrawn`, student `inactive` |
| Pending | Excluded from execution |

## Class progression

Uses school-wide **grades** ordered by `display_order`. No hardcoded class names.

## Section allocation

Destination sections are year-scoped. Automatic suggestion fills sections with the most remaining capacity (default capacity **60** when `sections.student_capacity` is null). Manual overrides and capacity validation apply before execution.

## Roll numbers

Unique per `school_id + academic_year_id + section_id + roll_number`. Suggestions use the next numeric roll in the destination section.

## Portal accounts

Promotion does **not** change portal usernames or passwords.

## Out of scope

Bulk import, inter-school transfer, admissions, and result-based auto-promotion remain unimplemented.