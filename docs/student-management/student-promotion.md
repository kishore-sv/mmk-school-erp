# Student promotion

School admins progress students from one academic year to the next inside **Student Management → Promotion** (`/student-management/promotion`).

## Workflow (default — promote one section)

1. Select **from** and **to** academic years (must differ).
2. Choose **source class** and **source section** in the leaving year (for example Class 1 · Section A in 2026–27).
3. The next class is chosen automatically from grade `display_order` (Class 1 → Class 2).
4. Choose the **destination section** in the new year (for example Section B in 2027–28).
5. Click **Review & promote this section**. The server prepares every student in that section with the next class, destination section, and new roll numbers.
6. Confirm in the preview sheet. **Section execute** enrolls only that section; the batch stays open until every section is promoted or you use advanced tools.

Repeat for each section. Portal usernames and passwords do not change.

## Workflow (advanced — entire year or exceptions)

Open **Advanced options** for per-student decisions (retained, completed, leaving), bulk edits, school-wide preview, and **execute entire year**.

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