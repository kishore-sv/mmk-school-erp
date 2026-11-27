# Academic management (school admin)

Grades, year-scoped sections, subjects, and grading settings exposed under **Academic Management** in school admin.

## API (`/api/v1/school`)

| Resource | Methods | Notes |
|----------|---------|--------|
| `/grades` | GET, POST | School-wide class labels (e.g. Class V). |
| `/grades/:id` | PATCH | No delete in this milestone. |
| `/sections?academicYearId=&gradeId=` | GET | `gradeId` optional. |
| `/sections` | POST | Requires `academicYearId` + `gradeId`. |
| `/sections/:id` | PATCH, DELETE | Archived sections cannot be deleted. |
| `/sections/copy-from-year` | POST | Copy active sections from source year into target; skips duplicate grade+code. |
| `/subjects` | GET, POST | School-wide catalogue. |
| `/subjects/:id` | PATCH, DELETE | |
| `/grading` | GET | Lazy-init settings + default A+–E bands. |
| `/grading/settings` | PATCH | `passPercentage`. |
| `/grading/bands` | POST | |
| `/grading/bands/:id` | PATCH, DELETE | |

## UI

- `/academic-management/classes` - grades CRUD (school-wide); sections per **selected** academic year; **Copy previous year sections** duplicates section rows into draft/upcoming years (grades unchanged)
- `/academic-management/subjects` - catalogue CRUD (shadcn **Table** list)
- `/academic-management/grading` - pass % and scale bands

## Database

Migration `0007_academic_structure.sql`: `grades`, `sections`, `subjects`, `school_grading_settings`, `grading_scale_bands`.