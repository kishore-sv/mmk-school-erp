# School feature entitlements — implementation report

## Catalogue

Authoritative definitions live in [`packages/entitlements/src/catalogue.ts`](../../packages/entitlements/src/catalogue.ts) and are synced to Postgres `product_features` on migrate via [`server/src/db/seed-product-features.ts`](../../server/src/db/seed-product-features.ts).

Parent modules include: `school_admin` (core), `admin_management` (core), `settings` (core), `academic_management`, `student_management`, `teacher_management`, `parent_management`, `public_website`, `admissions`, `timetable_management`, `attendance_management`, `examination_management`, `learning_classroom`, `fee_management`, `transport_management`, `communication`, `communication_chat` (portal/mobile only), and `reports_analytics`.

## Dependencies

Validated in `@mmk/entitlements` (`expandFeatureSelection`, `validateFeatureSelection`). Examples: `payment_gateways` → `fee_management`; examination children → `examinations`; `transport_student_allocation` → `transport_routes` + `student_directory`; `public_website` and `admissions` are independent.

## Database

- Migration: [`server/src/db/migrations/0053_school_feature_entitlements.sql`](../../server/src/db/migrations/0053_school_feature_entitlements.sql)
- Schema: [`server/src/db/schema/entitlements.ts`](../../server/src/db/schema/entitlements.ts)
- Schools: `features_revision`, `features_updated_at`
- Backfill: all existing schools receive all active features enabled

## Backend service

- [`server/src/features/entitlements/entitlements.service.ts`](../../server/src/features/entitlements/entitlements.service.ts)
- Redis cache: [`entitlements.cache.ts`](../../server/src/features/entitlements/entitlements.cache.ts)
- Invalidation + Socket emit: `school.features.updated`

## APIs

| Endpoint | Audience |
|----------|----------|
| `GET /v1/platform/features/catalogue` | Platform admin |
| `GET /v1/platform/schools/:id/features` | Platform admin |
| `PUT /v1/platform/schools/:id/features` | Platform admin |
| `GET /v1/school/features` | School admin (authenticated) |
| `GET /v1/school/portal/features` | Portal + mobile |
| School create `POST` body `featureKeys` optional | Platform admin |

RBAC layer unchanged. Disabled features return `403` + `FEATURE_NOT_ENABLED`.

## Middleware

[`api-route-features.ts`](../../server/src/features/entitlements/api-route-features.ts) maps HTTP prefixes to feature keys for school admin, portal, admission public, and applicant routers.

## Platform admin UI

- Create school: [`platform-admin/features/schools/school-features-modules-card.tsx`](../../platform-admin/features/schools/school-features-modules-card.tsx)
- Selector sheet: [`school-feature-selector.tsx`](../../platform-admin/features/schools/school-feature-selector.tsx)
- School detail: [`school-features-management.tsx`](../../platform-admin/features/schools/school-features-management.tsx)

## School admin

- Provider + sidebar filtering + route guard + `/feature-unavailable`

## Portals & mobile

- Portal: `PortalFeatureEntitlementsProvider`, filtered sidebars, `GET /portal/features`
- Mobile: fetch on login, clear on logout, `@mmk/entitlements` route helpers

## Public website & admissions

- `platformFeatures` on public website/context payloads
- Admission-portal UI respects platform `publicWebsite` before school CMS `websiteEnabled`
- APIs enforced on `/admissions/public/*` and `/admissions/applicant/*`

## Tests

- `packages/entitlements/src/validate.test.ts`
- `server/src/features/entitlements/entitlements.middleware.test.ts`

## Gaps

- Report catalogue may rely primarily on client-side exports; server gates `/analytics/*`
- Real-time client refresh on `school.features.updated` is optional; revision refetch on navigation/focus covers most cases