# School portal (teacher, student, parent)

The portal app (`portal/`, port 3002) is tenant-hosted at `{school-code}.localhost:3002` (local) or `{school-code}.mmkerp.com` (production).

This milestone delivers **authentication**, **role-scoped navigation shells**, **parent child-profile switching**, and **read-only dashboard / timetable / school calendar / profile** for all three roles (backed by `/v1/school/portal/*` APIs).

## Roles and entry points

| Role | Sign-in | Home |
| --- | --- | --- |
| Teacher | `/teacher/login` (work email + password) | `/teacher` |
| Student | `/student/login` (portal username + password) | `/student` |
| Parent | `/parent/login` (portal username + password) | `/parent` |

The landing page (`/`) lists the three sign-in entry points. Student and parent accounts share the same username format (`SCHOOLCODE-000001`) but the backend resolves role from the account record; each login screen sends the expected role.

Teachers use **work email** as the username (`staff_accounts.login_username`).

## Sessions

- **Local env:** copy `portal/.env.example` to `portal/.env.local` and set `SCHOOL_ACCESS_TOKEN_SECRET` to the **same value** as `server/` and `school-admin/.env.local`. Without it, Next.js middleware cannot verify portal JWTs and sign-in appears to do nothing after a successful API response.
- Cookies: `mmk_portal_access`, `mmk_portal_refresh`, `mmk_portal_csrf` (host-only on the portal origin).
- API base: `/v1/school/portal/auth/*` with `requireSchoolHost("portal")`.
- JWT includes `rol`, `eid`, and for parents `sel` (selected child student id).
- First login with a temporary password forces `/account/password` (`must_change_password`).

Session policy uses `school_portal` idle/absolute timeouts (`SCHOOL_PORTAL_IDLE_TIMEOUT_SECONDS`, `SCHOOL_PORTAL_ABSOLUTE_SESSION_SECONDS`).

Edge middleware and client `api()` refresh expired access JWTs using the refresh cookie. Concurrent refresh within `SESSION_REFRESH_GRACE_SECONDS` is handled server-side so tabs do not revoke the token family.

## Parent child switching

- One parent account, many `guardian_relationships`.
- After login, the server picks a default child (primary link, else first name).
- Parents with **two or more** linked children see a sidebar profile switcher (Instagram-style).
- `POST /portal/auth/select-child` validates the relationship and re-issues cookies.

Parents never impersonate the student account; the parent session stays active and only the **selected child context** changes.

## Teacher password recovery

- `/teacher/forgot-password` → email OTP → `/teacher/reset-password`.
- Student and parent recovery is **not** implemented yet.

## Portal feature APIs (signed-in)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/v1/school/portal/dashboard` | Today summary, class count, upcoming calendar chips |
| `GET` | `/v1/school/portal/calendar/month` | Same merged month data as school admin (read-only) |
| `GET` | `/v1/school/portal/timetable/week` | Effective timetable for teacher, student, or selected child |
| `GET` | `/v1/school/portal/profile` | Role-appropriate profile fields |

Teachers now have **Profile** and **School calendar** in the sidebar (student and parent already had profile / calendar).

Marketing pages: `/platform/{teacher,student,parent}-portal/profile` on the landing site.

## Deferred

- Student/parent forgot password
- Fees, marks, diary, and other feature UIs beyond shell pages
- Shared student/parent login on a single URL (optional future simplification)

## Mobile app

Unified login and role-specific navigation are documented in [Mobile architecture](../mobile/architecture.md). Mobile auth uses `/v1/mobile/portal/auth/*` with bearer tokens instead of portal cookies.

## Related docs

- [Student portal account management](../student-management/student-portal-account-management.md)
- [Sessions](../auth/sessions.md)
- [Mobile architecture](../mobile/architecture.md)