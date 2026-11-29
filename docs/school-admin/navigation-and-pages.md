# Navigation and pages

The sidebar has 16 top-level modules. Modules with sub-pages **do not** have a separate overview route or “Overview” subnav item-open the module in the sidebar and go straight to a leaf page (for example `/school-setup/profile`). Visiting a module root such as `/school-setup` redirects to that module’s **first** sub-page.

`/dashboard` is the only module without children; it is the home screen with setup checklist and counts.

**Implemented (working admin data):**

| Route | Purpose |
| --- | --- |
| `/dashboard` | Home: setup checklist, counts |
| `/school-setup/profile` | School profile and branding |
| `/school-setup/academic-years` | Academic years |
| `/school-setup/shifts` | Shifts |
| `/school-setup/working-days` | Working days |
| `/school-setup/calendar` | School calendar |
| `/academic-management/classes` | Classes and sections |
| `/academic-management/subjects` | Subjects |
| `/academic-management/grading` | Grading |
| `/student-management/directory` | Student directory, Add Student sheet, student profile |
| `/student-management/enrollment` | Placeholder - admissions/enrollment workflow not built |
| `/teacher-management/directory` | Teacher directory, Add Teacher sheet, teacher profile |
| `/teacher-management/departments` | Departments list and management |
| `/parent-management/directory` | Parent directory, Add Parent sheet, parent profile |

**Timetable management:**

| Route | Purpose |
| --- | --- |
| `/timetable-management/rooms` | Classrooms list and management |
| `/timetable-management` | Tabs: by section, by teacher, periods (`?tab=section\|teacher\|periods`) |

Legacy paths such as `/timetable-management/periods` redirect to the tab query on the main timetable page.

See `docs/timetable-management/overview.md`.

**Examination & assessment** (tabs on each page, `?tab=` preserved):

| Route | Tabs |
| --- | --- |
| `/examination-assessment/examinations` | structures · examinations · marks · published |
| `/examination-assessment/report-cards` | student · class · settings |

See `docs/examination-assessment/overview.md`.

**Fee management** (tabs on each page, `?tab=` preserved):

| Route | Tabs |
| --- | --- |
| `/fee-management/structures` | heads · structures · assignments |
| `/fee-management/collections` | dues · payments · providers · summary |

See `docs/fee-management/overview.md`.

**Placeholder modules** (shell copy on leaf pages until APIs exist):

- `/admission-management/*`
- `/attendance-management/*`, `/learning-classroom/*`
- `/transport-management/*`
- `/notifications-communication/announcements`

| Route | Purpose |
| --- | --- |
| `/reports-analytics/catalogue` | Report catalogue: filters, export formats, availability, links to source modules |
| `/notifications-communication/notifications` | Notification inbox (empty state in this milestone) |
| `/settings-permissions/security` | Password link, session policy, active sessions |
| `/settings-permissions/audit` | Searchable school audit log |

**Also:**

- `/login`, `/forgot-password`, `/reset-password`
- `/account/password`
- `/notifications` - redirects to `/notifications-communication/notifications`

The header notification control opens `/notifications-communication/notifications`. It does not invent notification records.

Breadcrumbs use **Dashboard → Module → Page**; the module step is not linked because module roots redirect.