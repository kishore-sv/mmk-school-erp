# Notifications — Phase B delivery infrastructure

## Ownership model

| Layer | Responsibility |
| --- | --- |
| API (`createNotificationsTransactional`) | Persist notification + recipients + deliveries + **pending** outbox |
| Inline compat (`NOTIFICATION_INLINE_DELIVERY=true`) | Best-effort Socket.IO + push enqueue **only when outbox will not duplicate** |
| **Server outbox runner** | Claims outbox rows, authoritative in-app emit + push enqueue |
| **Worker push processor** | Sends `push_delivery_jobs` via FCM/console with lease-based Redis claims |

## Inline → outbox rollout (mandatory order)

1. **Deploy** compatible API + worker code and run `bun --cwd server db:migrate`.
2. Keep `NOTIFICATION_INLINE_DELIVERY=true` and `NOTIFICATION_OUTBOX_ENABLED=true` initially. Inline emits are **suppressed** when a pending/processing/failed outbox row exists for the same channel (see `inline-delivery.ts`).
3. **Verify** outbox runner in staging: in-app ack rates, push job counts, no duplicate `notification:new`.
4. Set `NOTIFICATION_INLINE_DELIVERY=false` on all API instances.
5. Restart workers; confirm stale `push_delivery_jobs` in PostgreSQL are reconciled to Redis.
6. Validate delivery metrics and restart recovery (API + worker).

`NOTIFICATION_INLINE_DELIVERY=false` disables inline completely. Legacy rows without outbox still deliver via outbox once enabled.

## Outbox lifecycle

Statuses: `pending` → `processing` → `completed` | `failed` (retry) | `dead`

- Claim: `FOR UPDATE SKIP LOCKED`, priority order `critical` → `low`, then FIFO on `created_at`
- Stale `processing` rows reset to `pending` after `NOTIFICATION_OUTBOX_STALE_MS`
- Retries: exponential backoff on `failed`, max `NOTIFICATION_OUTBOX_MAX_ATTEMPTS`
- **API never sets `completed`**

## Multi-instance in-app acknowledgement

In-process `pendingAcks` is **not** used. Coordination uses Redis:

| Key / channel | Purpose |
| --- | --- |
| `mmk:notif:ack:state:{recipientRowId}` | `waiting` → `acked` or `timeout` |
| `mmk:notif:ack:signal:{recipientRowId}` | Pub/sub to wake waiters on any API instance |

Flow:

1. Outbox runner calls `beginDeliveryAckWait` then `waitForSharedDeliveryAck`.
2. Any API instance handling `notification:delivered` calls `recordSharedDeliveryAck` after auth checks.
3. Timeout uses a Lua script: only sets `timeout` if state is not already `acked`.
4. Before marking `ACK_TIMEOUT` in PostgreSQL, re-check Redis + DB `acknowledged` status.

This prevents cross-instance ACK_TIMEOUT and unnecessary push fallback.

## Push queue priority (`mmk:push:ready`)

`score = priorityRank × 10^15 + availableAtMs` (lower score = sooner `ZPOPMIN`)

## Push worker lease and recovery

FCM delivery is **at-least-once**, not exactly-once. If FCM accepts a message and the worker crashes before PostgreSQL is updated, a retry **may** duplicate the notification on the device.

Worker strategy:

| Redis key | Role |
| --- | --- |
| `mmk:push:ready` | Eligible jobs (priority score) |
| `mmk:push:processing` | Claimed jobs; score = lease expiry timestamp |
| `mmk:push:claim-score:{id}` | Original ready score for priority-preserving recovery |
| `mmk:push:payload:{id}` | Job JSON |

- **Claim:** Lua atomically recovers expired `processing` rows back to `ready`, then `ZPOPMIN` + move to `processing`.
- **Lease:** `PUSH_JOB_LEASE_MS` (default 120s).
- **Complete:** remove from `processing`, delete payload.
- **Shutdown:** in-flight jobs released to `ready` with stored score.
- **PostgreSQL reconcile (stale processing):** `processing` rows older than lease reset to `queued` and re-enqueued if payload exists.
- **PostgreSQL reconcile (queued → Redis):** On worker startup and every `PUSH_RECONCILE_INTERVAL_MS`, scan `status = 'queued'` jobs missing from Redis `ready`/`processing`; restore payload and `ZADD NX` with preserved `availableAtMs` (see `worker/src/queue/push-queue-reconcile.ts`).

## Push privacy (lock screen)

Sensitive types (attendance, fees, academic variables such as `studentName`) use **generic** FCM title/body via `push-privacy.ts`. **`CUSTOM` notifications default to generic push copy**; detailed copy requires server-only `pushSurfacePolicy: approved_non_sensitive` at creation time (client metadata cannot override). Full content remains in authenticated in-app delivery. FCM `data` carries only `notificationId` / `notificationRecipientId`.

## Push fallback

Push outbox waits until in-app is not `queued`/`processing`. If in-app is `acknowledged`, push is skipped. If in-app ends with `ACK_TIMEOUT`, presence no longer suppresses push tokens.

## Presence keys

- Device record: `mmk:presence:v1:{kind}:{userId}:{deviceId}`
- Socket set: `mmk:presence:v1:sockets:{kind}:{userId}:{deviceId}`
- Index: `mmk:presence:v1:index:{kind}:{userId}`

Heartbeats require the socket id to be a member of the device socket set (prevents cross-device heartbeat spoofing within a user session).

## Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `NOTIFICATION_INLINE_DELIVERY` | `true` | Legacy inline emit/enqueue |
| `NOTIFICATION_OUTBOX_ENABLED` | `true` | Outbox runner |
| `NOTIFICATION_DELIVERY_ACK_TIMEOUT_MS` | `8000` | In-app ack wait |
| `NOTIFICATION_PRESENCE_TTL_SECONDS` | `120` | Presence TTL |
| `PUSH_JOB_LEASE_MS` | `120000` | Push worker processing lease (worker + server reconcile) |
| `PUSH_RECONCILE_INTERVAL_MS` | `60000` | Worker PostgreSQL → Redis queue reconcile |
| `PUSH_PROVIDER` / `FCM_*` | | Worker FCM credentials |

## Staging validation

- [ ] Two API instances + Redis: ack on instance B clears waiter on instance A (integration test).
- [ ] `NOTIFICATION_INLINE_DELIVERY=false`: no duplicate Socket emits.
- [ ] Kill worker during `processing`: job reappears after lease.
- [ ] Sensitive notification push payload has no student names on lock screen.
- [ ] Redis restart: reconcile queued jobs from PostgreSQL (automated: `push-queue-reconcile.integration.test.ts`).

## Tests

```bash
bun --cwd server db:test:prepare
bun --cwd server test src/features/realtime/notifications/
bun --cwd server test src/features/realtime/notifications/delivery-ack-coordination.integration.test.ts
bun --cwd server test src/realtime/presence/redis-presence.integration.test.ts
bun --cwd worker test src/queue/push-claim.integration.test.ts
bun --cwd worker test src/queue/push-queue-reconcile.integration.test.ts
bun --cwd worker test src/queue/push-job-lifecycle.test.ts
```

Staging checklist: `docs/notifications/phase-b1-staging.md`. Runbook: `docs/notifications/phase-b2-staging-runbook.md`.  
Commands: `bun run notifications:staging-checklist`, `bun run notifications:staging-readiness`.

Requires Redis at `REDIS_URL` (default `redis://127.0.0.1:6379`). Set `SKIP_REDIS_INTEGRATION=true` to skip (not recommended for sign-off).

## Operations

```bash
bun --cwd server db:migrate
bun --cwd server dev
bun --cwd worker dev
```