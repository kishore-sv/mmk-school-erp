# Academic & attendance notification templates

Phase: Business notifications on top of the centralized registry and Phase B delivery pipeline (`createNotificationsTransactional` → PostgreSQL → outbox → Socket.IO / FCM).

## Architecture audit (integration points)

| Domain | Trigger location | When |
| --- | --- | --- |
| Timetable | `server/src/features/school/timetable/timetable.operations.ts` | After successful suspend, move, series/occurrence/future entry updates |
| Student attendance | `server/src/features/school/attendance/attendance.service.ts` (`saveStudentRegister`) | After persisted upsert; transition **to** `absent` only (covers school admin + portal class teacher) |
| Teacher attendance | `server/src/features/school/attendance/attendance.service.ts` (`saveTeacherRegister`) | After persisted upsert; transition **to** `absent` for the affected staff member |

Recipient resolution is server-side only in `server/src/features/school/academic-notifications/recipient-resolution.service.ts`.

## Notification types

| Type | Category | Priority | Icon | Route |
| --- | --- | --- | --- | --- |
| `TIMETABLE_PERIOD_CANCELLED` | academics | high | `calendar` (blue) | `timetable.view` |
| `TIMETABLE_PERIOD_RESCHEDULED` | academics | high | `calendar` | `timetable.view` |
| `TIMETABLE_TEACHER_CHANGED` | academics | high | `calendar` | `timetable.view` |
| `TIMETABLE_SUBJECT_CHANGED` | academics | high | `calendar` | `timetable.view` |
| `TIMETABLE_PERIOD_UPDATED` | academics | normal | `calendar` | `timetable.view` |
| `STUDENT_MARKED_ABSENT` | attendance | high | `calendar-x` (danger) | `attendance.student` |
| `TEACHER_MARKED_ABSENT` | attendance | high | `user-check` (danger) | `attendance.teacher` |

Registry source of truth: `server/src/features/realtime/notifications/notification-registry.ts`.

Timetable copy uses a pre-rendered `{description}` variable so one notification row can carry exact subject/class/date/time text.

Student absence copy is audience-specific (separate transactional creates for student vs guardians) with the same type and different `{description}` values.

## Recipients

### Timetable

For the affected class/section(s):

- Active `portal_student` accounts for enrolled students
- Active `portal_parent` accounts linked via `guardian_relationships`
- Active `portal_teacher` accounts for incoming/outgoing assigned teachers

Recipients are deduplicated by `kind:recipientId`. Cross-school isolation uses `school_id` on enrollments and accounts.

### Student absent

- The student’s `portal_student` account
- All active guardians with `portal_parent` accounts for that student

### Teacher absent

- Only the affected teacher’s `portal_teacher` account

## State-transition rules (mandatory)

### Attendance

1. `SELECT … FOR UPDATE` on the attendance session, then on existing register rows, inside the same transaction as the upsert.
2. Previous status is read from PostgreSQL **before** the upsert (never from the client).
3. After upsert, transition detection compares **persisted** status (from `RETURNING`) to the locked pre-image.
4. `STUDENT_MARKED_ABSENT` / `TEACHER_MARKED_ABSENT` fire only when prior status ≠ `absent` and new persisted status = `absent`.
5. Notification rows and outbox records are created in that same transaction via `createNotificationsTransactional(…, tx)`; delivery runs after commit.
6. Idempotency keys: `attendance-absent:{scope}:{sessionId}:{entityId}:{from}->absent:{committedAt ISO}` so a later `present → absent` cycle gets a new key, while retries of the same committed transition dedupe.

### Timetable

1. Compare persisted entry columns before vs after (`timetablePersistedEntryMeaningfullyChanged` + `classifyTimetableEntryChange`).
2. No notification when scheduling columns are unchanged (notes-only / revision-only saves).
3. Suspend notifications are created inside the suspend transaction (only placements that were not already suspended).
4. Series entry updates skip notification dispatch when persisted scheduling fields are unchanged.

## Idempotency

- **Student / teacher absence:** Transition-gated; keys include committed `updatedAt` from the attendance row.
- **Timetable:** Keys are scoped per operation (`suspend`, `move`, `series-update`, etc.), occurrence date, and entry revision where applicable.

## Date / time

- Calendar dates: `formatSchoolDateDisplay` → `DD/MM/YYYY` (`server/src/features/realtime/notifications/format-school-datetime.ts`)
- Period times: `formatTime12h` → `hh:mm AM/PM` (Asia/Kolkata school timezone for “today” fallbacks via `todayInSchoolTimezone`)

## Delivery

Uses existing `scheduleDeliverNotificationsAfterCreate` → outbox + inline delivery, Socket.IO `notificationNew`, push privacy rules for attendance/academics categories (generic lock-screen copy unless allowlisted).

Announcement unread counts are untouched.

## Tests

Unit tests: `server/src/features/school/academic-notifications/academic-attendance-notifications.test.ts`

Run:

```bash
cd server && NODE_ENV=test bun test src/features/school/academic-notifications/academic-attendance-notifications.test.ts src/features/realtime/notifications/notification-visual-sync.test.ts src/features/realtime/notifications.test.ts
```

**Last run (2026-12-02):** 39 pass, 0 fail — `academic-attendance-notifications.test.ts` (9), `notification-visual-sync.test.ts` (2), `notifications.test.ts` (20), `push-privacy.test.ts` (8).

## Known limitations

- Timetable notifications are not emitted for draft-only or `confirm: false` preview responses.
- `createEntry` (brand-new slots) does not notify until a subsequent change operation runs.
- School-admin timetable deep links open `/timetable-management` without full board query state.
- Push surfaces remain privacy-safe (generic attendance/academic copy on lock screen per Phase B.2).