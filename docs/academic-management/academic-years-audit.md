# Academic Years - implementation audit (School Admin)

Date: 2026-11-21

## Scope

School Admin `/school-setup/academic-years` and `GET/POST/PATCH /v1/school/academic-years` plus status transitions implemented in this milestone.

## Architecture

- **Database:** `academic_years` table (migration `0005_academic_years.sql`), tenant-scoped by `school_id`.
- **API:** List, create, patch, `POST …/activate`, `POST …/deactivate`.
- **UI:** `school-admin/features/school-setup/academic-years-manager.tsx` (all years in a shadcn **Table**; add/edit form unchanged).

## Problems identified

1. **No deactivate workflow** - After activation, admins could not clear the active year; Edit/Set active controls disappeared for non-draft/upcoming rows.
2. **Edit locked for active years** - Backend rejected all edits when status was `active`, with no UI path to change even safe fields (name, description, admission dates).
3. **Arbitrary status via PATCH** - Update schema allowed `status` changes on draft/upcoming outside dedicated transition endpoints.

## Changes made

| Area | Change |
|------|--------|
| API | `POST /v1/school/academic-years/{id}/deactivate` - `active` → `upcoming`, with school audit `school.academic_year_deactivated`. |
| Service | Active years: allow PATCH for name, description, admission dates only; block code/date/overlap until deactivated. Completed/archived remain non-editable. |
| Schema | Removed `status` from PATCH body; admission date cross-field validation on update. |
| UI | Edit and Deactivate on active year (summary card and list); form disables code/term dates while editing an active year. Success/failure feedback uses Sonner via `@/lib/notify` (see `docs/ui-conventions.md`). |

## Status transitions (current)

| From | To | Mechanism |
|------|-----|-----------|
| draft / upcoming | active | `POST …/activate` (previous `active` → `completed` in one transaction) |
| active | upcoming | `POST …/deactivate` |
| draft / upcoming | (fields) | `PATCH` |
| active | (limited fields) | `PATCH` |
| completed / archived | - | Locked |

**Not yet implemented:** `upcoming` promotion from `draft` via dedicated action, `complete`, `archive`, server-side list pagination/search, DD/MM/YYYY date pickers, concurrent-activation stress tests, cross-tenant HTTP tests.

## Tenant isolation

All queries filter by `school_id` from resolved tenant host/session; IDs are not trusted from the client for school scope.

## Tests executed

```text
bun --cwd server test src/features/school/academic-years/academic-years.test.ts
```

Result: **1 pass** - create, overlap 409, list, activate, active partial edit, active date change 409, deactivate, full edit after deactivate.

## Remaining limitations

- Archive/complete endpoints per API contract doc are not implemented.
- Listing is unpaginated (acceptable for small schools; revisit when volume grows).
- Date inputs remain HTML `type="date"` (ISO); UI spec DD/MM/YYYY deferred.
- Activate still auto-completes the prior active year (documented behavior; not configurable yet).

## Intentionally deferred

Classes, sections, terms, timetable, attendance, exams, fees, and promotion modules.