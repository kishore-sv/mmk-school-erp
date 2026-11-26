# Student creation

Add Student opens a right Sheet (not a route). Drafts: `GET /students/drafts/current`, `PATCH /students/drafts/:id` (debounced). Submit: `POST /students` in one transaction (student, enrollment, parents/guardians, optional portal account).

School Admin copy uses **parent/guardian** (table column, grid, sheet section, profile tab) rather than “Guardian” alone.

Section dropdowns show **`{grade}-{section}`** labels (for example `1-A`, `2-A`) so the same section name in different grades is distinguishable.

Roll numbers are unique per section and academic year. Portal username equals roll number within the school tenant.

Photos: `POST /students/photo-uploads` using the same storage pattern as branding uploads.