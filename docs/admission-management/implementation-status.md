# Admission Management - implementation status

Last updated: December 2026 (School Admin milestone 2 - applications backend + admin UI).

## Assessment summary

### Existing frontend (school-admin)

| Area | Status |
| --- | --- |
| Routes `/admission-management/applications`, `/enquiries` | In navigation; previously empty `ModuleScreen` placeholder |
| Route `/student-management/enrollment` | Coming-soon placeholder |
| Route `/admission-management/admissions-portal` | Not in navigation (added in milestone 1) |
| `ModuleScreen`, `PageHeader`, permissions via `RouteAccessGate` | Ready |
| Reference modules: Student directory, Fee collections (tabs + API), Notifications inbox | Patterns to reuse |
| Notification bell in dashboard header | Implemented; inbox at `/notifications-communication/notifications` |

### Existing backend

| Area | Status |
| --- | --- |
| Admission applications (+ documents, events, notes, corrections, applicant auth) | **Migrated** - `server/src/db/schema/admissions.ts`, migration `0035_admission_applications.sql` |
| Admission cycles / portal site (draft + published) | **Migrated** - `0036_admission_portal.sql`, `0037_admission_portal_builder.sql` |
| Enquiries (applicant + public) | Partial - tables exist; limited admin APIs |
| School Admin HTTP APIs - applications review, enrollment lists, applicant submit | **Implemented** under `/admission-applications/*`, `/admission-enrollments/*`, `/admissions/applicant/*` |
| Student create / enrollment services | **Implemented** (`students.service.ts`, enrollments) - direct admin path only |
| Academic years (includes `admission_start_date` / `admission_end_date` on ERP years) | Implemented - separate from admission **cycles** in requirements |
| Paytm / fee payment providers | Implemented for school fees - not wired to application fees |
| In-app notifications infrastructure | Implemented - admission emitters on submit, correction resubmit, accept, reopen |
| `admission-portal` app | **In progress** - tenant host, public site, auth (email OTP), dashboard, applications, queries, payments UI; wired to `/admissions/public/*` and `/admissions/applicant/*` |

### Permission resources (existing)

- `admission.applications` → `/admission-management/applications`
- `admission.enquiries` → `/admission-management/enquiries`
- `student.enrollment` → `/student-management/enrollment`

Added in milestone 1:

- `admission.portal` → `/admission-management/admissions-portal`

### Missing backend (remaining)

1. Admission **cycles** entity (fees, eligible classes) separate from ERP academic years.
2. Enquiries tables + admin APIs (`/admission-enquiries` - school-admin client stubs only).
3. ~~Dedicated public admissions host~~ - `{school-code}.localhost:3003` / `{school-code}.admissions.mmkerp.com` + verified custom domains; applicant routes on admissions host (school-admin host still accepted in tests).
4. Applicant document upload (S3 intent/complete) and portal form configuration.
5. Application fee payments (Paytm) - columns exist; provider not wired.
6. **Enrollment convert** transaction (`accepted` → `enrolled`, student record) - pending queue API only.
7. Public contact form → enquiry email workflow.

### Proposed implementation sequence

1. **School Admin UI shells** (this milestone) - tabs, filters, empty/error states, honest “API not available” banner; portal builder tabs as planned workspaces.
2. **Database + core admission application service** - cycles, applications, status machine, audit/history.
3. **Admin APIs + wire Applications page** - list, detail, review actions.
4. **Enquiries** - parent queries vs public contact; admin replies where supported.
5. **Enrollment page** - pending accepted applications → enroll using existing student services.
6. **Notification emitters** on submission, correction, enquiry, payment, enrollment failure.
7. ~~**Admissions portal builder** backend~~ - delivered (draft/publish, templates, sections, theme, form, cycles, domains, SEO, settings).
8. **Public admission-portal** - standardized multi-page public website (`templateId: standard`, `schemaVersion: 1`) with draft/publish snapshot, School Admin **Public website** CMS, gallery/facilities/announcements/testimonials tables, portal asset uploads, and ISR revalidation hook.

### Business-rule notes

- ERP academic year admission dates ≠ admission **cycle** entity in requirements; product needs dedicated `admission_cycles` (or equivalent) with fees and eligible classes.
- Contract uses `POST /admission-applications/{id}/convert`; requirements say manual enrollment without auto-convert on accept - align API naming with enroll action + enrolled status.
- Sensitive action permissions (e.g. `admission.convert`, refunds) should be added to `PERMISSION_ACTIONS` when backend exists; not added until endpoints exist.

## Milestone 2 - Applications (delivered)

- PostgreSQL schema: applications, documents, timeline events, admin notes, correction requests, applicant accounts/sessions, application number counter.
- Admin APIs: list (tabs/filters/pagination), detail, accept/reject/reopen, request corrections, add note, presigned document download, verification status.
- Applicant APIs: register/login, create draft, submit, resubmit corrections (duplicate check on submit).
- Status machine with `statusVersion` / `409 STALE_STATE`; correction overdue flag (no auto-reject).
- Emails + admin in-app notifications on key transitions.
- School Admin UI: `/admission-management/applications` (tabs, filters, table) + `/admission-management/applications/[id]` profile with actions.
- Integration test: `server/src/features/school/admissions/admissions.applications.test.ts`.

## Milestone - Admissions portal builder (delivered)

- School Admin UI at `/admission-management/admissions-portal` - nine workspace tabs, draft autosave, in-app preview renderer (local copy per app), publish confirmation.
- Backend `/admission-portal-builder/*` - draft patch, transactional publish + history, cycles, custom domain TXT verify, RBAC `admission.portal`.
- Public API uses `published_website`, `published_settings`, `published_form_config`; applications respect `applicationsEnabled`.
- Admission portal: home page uses shared renderer; `generateMetadata`, `robots.ts`, `sitemap.ts`.
- Integration test: `server/src/features/school/admissions/admission-portal-builder.test.ts`.

### Builder gaps (follow-up)

- Rich media uploader UI in School Admin (API routes for `admission_portal_asset` are in place).
- Automatic cycle close job vs date; SSL + redirect when custom domain is primary.
- Rich section variants (video hero, multi-column footer) in shared renderer.
- In-app notifications on domain verify failure and publish failure.

## Milestone 1 (School Admin) - delivered in repo

- Navigation entry for Admissions portal builder.
- Feature workspaces: Applications, Enquiries, Enrollment, Admissions portal (tabbed UI).
- Client API module targeting documented paths (surfaces 404 until server exists).
- Admission notification **types** and **route keys** in server registry (no emitters yet).
- School Admin notification visuals for admission types.

## Verification

```bash
bun --cwd school-admin run lint
bun --cwd school-admin run typecheck
bun --cwd server test --max-concurrency 1 src/features/realtime/notifications/notification-visual-sync.test.ts
```