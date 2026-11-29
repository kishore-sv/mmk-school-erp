# Admin management — implementation status

## Implemented

- Database roles, page permissions, and sensitive action grants (`0020_school_admin_rbac`).
- Super Admin flag with backfill for earliest administrator per school.
- Admin directory and Roles & permissions UI.
- Page-level Read/Write matrix with write ⇒ read enforcement.
- Sidebar filtering from `/auth/me` authorization payload.
- Frontend route guard (`/forbidden`) from effective permissions.
- Central API authorization middleware on `/v1/school/*` protected routes.
- Administrator lifecycle: create, update status, password reset, session revocation on deactivation/reset.
- Audit actions for administrator and role changes (visible on Settings → Audit).
- Finance Admin integration test (`admin-rbac.test.ts`).

## Deferred / limitations

- Administrator welcome and password emails.
- MFA enrollment and enforcement.
- Per-administrator permission overrides (role-only model).
- Dedicated administrator activity tab (audit log covers admin events).
- Mobile-optimized permission matrix (functional but dense on small screens).

## Verification checklist

See the product specification final verification list; run `bun test` in `server/` after migrations.