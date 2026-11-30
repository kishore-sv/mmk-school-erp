# Notifications — Phase A core (database + registry)

Phase A adds normalized notification storage and a central registry while keeping the existing realtime integration boundary under `server/src/features/realtime/`.

## Schema (migration `0025_notification_core`)

| Table | Purpose |
| --- | --- |
| `notifications` | Canonical notification content, type, priority, action metadata, idempotency key |
| `notification_recipients` | Per-user inbox row and read state (**API `id` = this row’s id**) |
| `notification_deliveries` | Per-channel delivery tracking (`in_app`, `push`) |
| `notification_outbox` | Durable delivery jobs for Phase B workers |

Legacy table `in_app_notifications` from migration `0024` is **retained** and **not dropped**. Existing rows are copied into the new tables with:

- `notifications.source_module = 'legacy_migration'`
- `notifications.notification_type = 'LEGACY_IN_APP'`
- `notification_recipients.id` = former `in_app_notifications.id` (API compatibility)
- `notification_recipients.notification_id` = same uuid as legacy row (1:1 legacy shape)

`push_delivery_jobs.notification_recipient_id` references `notification_recipients.id` (inbox id). Legacy rows migrated from `in_app_notifications` keep the same uuid values.

## Registry

Location: `server/src/features/realtime/notifications/`

- `notification-registry.ts` — typed definitions (`STUDENT_ABSENT`, `FEE_REMINDER`, `ANNOUNCEMENT_PUBLISHED`, `CUSTOM`, `LEGACY_IN_APP`)
- `notification-templates.ts` — `{variable}` rendering and validation
- `notification-routes.ts` — allowlisted `actionKey` → app destinations (no arbitrary URLs)
- `notification-priorities.ts` — priority enum and rank

Example types are registered **without** business-event triggers.

## Creating notifications

Use `createNotificationsTransactional()` or `createTypedNotification()`:

1. Validate type against registry
2. Render templates
3. Insert notification + recipients + deliveries + outbox in one transaction
4. Return stable recipient row ids

### Outbox vs inline delivery (Phase A)

| Step | Owner |
| --- | --- |
| Insert notification + recipients + outbox + deliveries | API transaction (`pending` outbox) |
| Socket.IO emit + unread badge | `persistAndDeliverNotification()` (compat) |
| `push_delivery_jobs` enqueue | `persistAndDeliverNotification()` when `enqueuePush` |
| Outbox `completed` | **Phase B worker only** (see `notification-outbox-contract.ts`) |

API code **must not** set outbox rows to `completed`. Inline emit updates `notification_deliveries` only (`recordInlineInAppDelivery` / `recordInlinePushEnqueue`). If Socket.IO is unavailable, in-app delivery stays `queued` for worker retry.

Idempotent `persistAndDeliverNotification` skips a second Socket.IO emit when in-app delivery is already `sent` or `processing`.

### Phase B transition

Workers claim outbox rows (`pending` → `processing`), perform delivery (or skip if `notification_deliveries` already finalized), then set outbox `completed`. Push outbox handler must not duplicate `push_delivery_jobs` (idempotency keys on jobs).

`persistAndDeliverNotification()` remains the compatibility entry point for direct title/body messages (`CUSTOM` type).

## Idempotency

Optional `idempotencyKey` on `notifications` (unique). Duplicate create requests return existing recipient rows without inserting again.

## REST API (unchanged paths)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `.../realtime/notifications` | Cursor pagination; `?read=unread\|read\|all`, `?since=ISO`, `?limit=` |
| GET | `.../realtime/notifications/unread-count` | Server-authoritative |
| PATCH | `.../realtime/notifications/:id/read` | `:id` = recipient row id |
| POST | `.../realtime/notifications/read-all` | |

### DTO compatibility

`NotificationDto` keeps original fields. Optional additions: `type`, `category`, `priority`, `iconKey`, `actionKey`. Same fields are also present inside `metadata` for older clients that only read `metadata`.

## Read/unread

Unread state lives on `notification_recipients.read_at` only. Counts and list filters use joins to `notifications` for school scope.

## Phase B (not in Phase A)

- Priority outbox workers
- Presence-aware in-app vs push
- FCM provider wiring
- Announcement publish → notification fan-out

## Tests

```bash
bun --cwd server db:test:prepare
bun --cwd server test src/features/realtime/notifications.test.ts
```