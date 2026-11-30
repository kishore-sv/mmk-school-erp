# Announcements — Phase C backend

## Data model

| Table | Purpose |
| --- | --- |
| `announcements` | Draft / scheduled / published / archived content; `scope` (`school` \| `platform`); optional `school_id` / `tenant_id` for platform rows |
| `announcement_recipients` | Per-user inbox and read state (`read_at`) |
| `announcement_attachments` | Links completed `storage_uploads` (`announcement_attachment` purpose) |

Migrations: `0030_announcements_phase_c.sql` (enum `scheduled`), `0031_announcements_phase_c_tables.sql`.

Existing announcement rows remain `scope = school` with non-null `school_id`.

## Lifecycle

| Status | Visibility |
| --- | --- |
| `draft` | Management APIs only |
| `scheduled` | Management only until `scheduled_publish_at`; server scheduler publishes when due |
| `published` | Recipients with inbox rows; `published_at` and publisher retained |
| `archived` | Hidden from active inbox; not hard-deleted |

Publish uses conditional update (`draft`/`scheduled` → `published`) and `publish_idempotency_key` (`announcement-publish:{id}`) for idempotent notification fan-out.

## Targeting

JSON `targeting` on `announcements`:

- **Platform:** `schoolMode` `all_active` \| `selected`, optional `schoolIds`, `audiences[]`
- **School:** `audiences[]`, optional `classSections[]` (grade + section, validated against school)

Audiences: `school_admin`, `portal_teacher`, `portal_parent`, `portal_student`. Resolution uses live account tables; client-supplied user IDs are not accepted.

## Recipient resolution

`announcement-targeting.service.ts` resolves recipients server-side, dedupes by kind + id, and inserts in batches of 500 with `ON CONFLICT DO NOTHING`.

## REST API

Base paths: school `/v1/school/realtime/announcements`, portal/mobile same prefix, platform `/v1/platform/realtime/announcements`.

### Management (school admin)

| Method | Path |
| --- | --- |
| GET | `/manage`, `/manage/:id` |
| POST | `/` (create draft) |
| PATCH | `/:id` |
| POST | `/:id/preview-recipients` |
| POST | `/:id/publish`, `/:id/schedule`, `/:id/archive` |
| POST | `/:id/attachments/intent`, `/:id/attachments` |
| DELETE | `/:id/attachments/:attachmentId` |

### Management (platform admin)

Same shapes under platform router (platform-scoped create/update).

### Inbox (portal, mobile, school admin as recipient)

| Method | Path |
| --- | --- |
| GET | `/inbox`, `/inbox/unread-count`, `/inbox/:inboxId` |
| PATCH | `/inbox/:inboxId/read` |
| POST | `/inbox/read-all` |
| GET | `/:id/attachments/:attachmentId/download` |

`GET /announcements` (legacy): school admin → management list; portal/mobile → inbox page.

RBAC: `communication.announcements` via `api-route-permissions.ts` for `/realtime/announcements`.

## Attachments

Upload intent → presigned PUT → complete upload in `storage_uploads` → attach by `uploadId`. Object keys:

- School: `tenants/{tenantId}/schools/{schoolId}/announcements/{announcementId}/…`
- Platform: `platform/announcements/{announcementId}/…`

Download: short-lived presigned URL; recipient must own an `announcement_recipients` row.

## Notification integration

On publish, `createNotificationsTransactional({ type: "ANNOUNCEMENT_PUBLISHED", idempotencyKey: announcement-publish:{id} })` in the same database transaction as recipient inserts. Uses existing outbox and push pipeline (`source_module = announcements`).

## Socket events

Reuse `announcement:new`, `announcement:updated`, `announcement:archived` on `school:{schoolId}:announcements`. Emitted per affected school after publish/archive; read updates emit `announcement:updated` with inbox payload.

## Authorization

- School admins: school scope only; cannot target other schools.
- Platform admins: platform scope; school IDs validated against active schools.
- Inbox: `recipient_kind` + `recipient_id` + `school_id` enforced on every read/download.

Audit: `insertSchoolAudit` / `insertAudit` for create, update, schedule, publish, archive, attachment add/remove.

## Scheduled publication

`startAnnouncementScheduler()` in `server.ts` polls `processDueScheduledAnnouncements()` (default 60s). Intended for simple one-shot schedule only.

Due rows are claimed with `SELECT … FOR UPDATE SKIP LOCKED` before publish so multiple API instances do not process the same scheduled row in one tick. Publication remains safe across instances because `publishAnnouncement` uses a conditional status transition (`draft`/`scheduled` → `published`), idempotent notification fan-out (`announcement-publish:{id}`), and batched recipient insert with `ON CONFLICT DO NOTHING`. A failed publish in one tick is logged and other due rows continue; scheduled rows stay `scheduled` until a successful publish (transaction rollback on failure).

## Attachments (Phase C / D)

| Step | School | Platform |
| --- | --- | --- |
| Intent | `POST …/attachments/intent` | same |
| Complete upload | `POST …/attachments/uploads/:uploadId/complete` | same |
| Attach | `POST …/attachments` | same |
| Remove | `DELETE …/attachments/:attachmentId` | same |

## Tests

```bash
bun --cwd server db:test:prepare
bun --cwd server test src/features/announcements/announcements.test.ts
bun --cwd server test src/features/realtime/notifications.test.ts
bun --cwd server test src/features/realtime/realtime.test.ts
```

### Results (closure audit)

- `announcements.test.ts`: **10 pass**, 0 fail (includes concurrent publish, scheduler idempotency)
- `notifications.test.ts` + `realtime.test.ts`: run with commands above after migrate

## Limitations

- No Phase D UI, mobile UI, chat, or email channel.
- Very large audiences: notification create loops in one transaction (batch recipient insert only).
- Platform attachment uploads use platform object key prefix (nullable `storage_uploads.school_id`).
- Scheduler is in-process poll (no separate worker queue).