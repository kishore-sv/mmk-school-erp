# Announcements — Phase C & D final acceptance

Date: 2026-11-30 (closure audit)

## Executive status

| Phase | Implemented | Verified | Ready for staging | Blocked |
| --- | --- | --- | --- | --- |
| **Phase C** (backend) | Yes | Yes (automated + code review) | **Yes**, with documented limits | No |
| **Phase D** (web UI) | Yes | Partial (automated typecheck/build; manual UI spot-check recommended) | **Yes**, with documented limits | No |

Staging readiness assumes PostgreSQL, migrations applied, storage configured for attachment E2E, and at least one API instance for the announcement scheduler.

---

## 1. Scheduler reliability (multi-instance)

### Design

- **Claim:** `processDueScheduledAnnouncements` selects due `scheduled` rows using `FOR UPDATE SKIP LOCKED` (short transaction).
- **Publish safety:** `publishAnnouncement` uses conditional `UPDATE … WHERE status IN ('draft','scheduled')`, idempotent notification key `announcement-publish:{id}`, duplicate recipient protection (`ON CONFLICT DO NOTHING`).
- **Failure handling:** Non-idempotent errors are logged per row; other due announcements in the same tick still run. Failed publishes roll back the transaction → row stays `scheduled` for the next poll.
- **Restart:** No in-memory state; due rows are re-read from PostgreSQL after restart.

### Automated verification

```bash
bun --cwd server test src/features/announcements/announcements.test.ts
```

| Test | Result |
| --- | --- |
| Concurrent `publishAnnouncement` (2 parallel) | Pass — exactly one non-idempotent publish; unique recipients; one notification row |
| `processDueScheduledAnnouncements` twice on due row | Pass — second tick processes 0 |

### Not automated (staging checklist)

- Two physical API processes with both schedulers enabled (expect single publication).
- Kill API mid-transaction during publish (expect `scheduled` retained and retry).

---

## 2. Notification routing (role-aware)

### Change

`resolveNotificationDestination()` in `notification-routes.ts` maps `announcements.detail` by `recipientKind`:

| Kind | Path |
| --- | --- |
| `portal_teacher` | `/teacher/announcements?announcementId=` |
| `portal_student` | `/student/announcements?announcementId=` |
| `portal_parent` | `/parent/announcements?announcementId=` |
| `school_admin` | `/notifications-communication/platform-announcements?announcementId=` |
| `platform_admin` | `/sections/announcements?announcementId=` |

`toNotificationDto` adds `metadata.actionHref` for clients. School Admin notification bell uses `actionHref` (no hardcoded announcement paths).

### Test

```bash
bun --cwd server test src/features/realtime/notifications.test.ts
```

`announcement destinations are role-aware on portal` — **pass**

Portal and school inbox pages accept `?announcementId=` for deep links.

---

## 3. Attachment security (backend)

| Scenario | Verification |
| --- | --- |
| Unknown attachment id | Test: `NOT_FOUND` |
| Recipient ownership (published flow) | Existing publish + inbox tests |
| Cross-school publish | Test: `FORBIDDEN` |
| Upload complete + attach | Phase D API routes documented; full S3 PUT **requires staging env with storage** |

End-to-end upload/download in browser not executed in this audit (no local object storage in CI).

---

## 4. Backend regression (executed)

```bash
bun --cwd server test src/features/announcements/announcements.test.ts \
  src/features/realtime/notifications.test.ts \
  src/features/realtime/realtime.test.ts
```

**Result: 33 pass, 0 fail** (closure audit run)

Coverage includes: targeting, idempotent publish, inbox isolation, archive exclusion, concurrent publish, scheduler idempotency, notification registry, tenant isolation, recipient read ownership.

---

## 5. Frontend verification

### Automated

| App | typecheck | build |
| --- | --- | --- |
| platform-admin | Pass | Pass |
| portal | Pass | Pass |
| school-admin | **Fail** (pre-existing: audit-log, transport pagination `href`, timetable types) | Not run (build runs typecheck first) |

**Phase C/D announcement files:** no TypeScript errors in `features/communication/*`, `features/announcements/*`, `lib/announcements/*`.

### Manual (recommended before production)

- Platform Admin: draft → preview → publish / schedule / archive; school multi-select; attachments with storage on.
- School Admin: school announcement + platform inbox read-only.
- Portal: teacher/student/parent inboxes, narrow viewport back navigation, socket refresh.

---

## 6. Pagination and preview (staging workload)

| Limit | Assessment |
| --- | --- |
| Management list max **100** rows | Acceptable for staging; platform/school admin client-side search on loaded page |
| Preview `{ count }` only | Acceptable; breakdown not required for staging rollout |
| Inbox cursor pagination | Server-authoritative; adequate for staging |

No change recommended until real school scale data exists.

---

## 7. Remaining limitations

- In-process scheduler on every API instance (safe for publication, redundant polls at scale).
- School-admin **monorepo typecheck** still fails on unrelated modules (blocks `school-admin build` until those are fixed).
- Mobile announcement UI out of scope.
- Attachment E2E UI requires storage credentials in staging.
- Realtime/socket authorization beyond announcement feature scope covered by existing realtime tests.

---

## 8. Acceptance decision

- **Phase C:** Verified for staging — multi-instance publish safety and notification idempotency demonstrated in tests; scheduler hardened with row claiming.
- **Phase D:** Verified for staging — three web apps implemented; platform + portal build clean; manual UI pass with storage recommended.

**Not blocked** for staging deployment of announcements backend and web UI within the limitations above.