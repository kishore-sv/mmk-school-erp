# Phase B.1 — Staging deployment, validation, and sign-off

This document covers staging configuration, acceptance testing, and deployment commands for notification Phase B reliability work. **Staging acceptance has not been executed in this repository run** unless your team records evidence below.

## Deployment topology (staging target)

| Component | Count | Notes |
| --- | --- | --- |
| API (`server`) | 2 | Socket.IO + Redis adapter; shared `POSTGRES_URL` + `REDIS_URL` |
| Worker | 1+ | Email + push processors; push reconcile on startup + interval |
| Redis | 1 | Queue + presence + delivery ack coordination |
| PostgreSQL | 1 | Migrations through `0028_push_priority_provider.sql` |
| Firebase | Staging project | Worker-only `FCM_*` credentials |

## PostgreSQL migrations

Run before API or worker rollouts:

```bash
bun --cwd server db:migrate
```

Required through migration **0029** (`provider_accepted_at` for durable FCM acceptance; includes **0028** priority/provider fields).

## Environment variables

### API (both replicas)

| Variable | Staging guidance |
| --- | --- |
| `POSTGRES_URL` | Staging database URL |
| `REDIS_URL` | Shared Redis |
| `NOTIFICATION_INLINE_DELIVERY` | Start `true`, move to `false` after outbox verification |
| `NOTIFICATION_OUTBOX_ENABLED` | `true` |
| `NOTIFICATION_DELIVERY_ACK_TIMEOUT_MS` | `8000` (tune if mobile networks are slow) |
| `NOTIFICATION_PRESENCE_TTL_SECONDS` | `120` |
| `PUSH_PROVIDER` | `console` on API (enqueue only); FCM on worker |

### Worker

| Variable | Staging guidance |
| --- | --- |
| `POSTGRES_URL` | Same as API |
| `REDIS_URL` | Same as API |
| `PUSH_PROVIDER` | `fcm` with staging Firebase service account |
| `FCM_PROJECT_ID` / `FCM_CLIENT_EMAIL` / `FCM_PRIVATE_KEY` | Staging only; never in frontends |
| `PUSH_JOB_LEASE_MS` | `120000` |
| `PUSH_RECONCILE_INTERVAL_MS` | `60000` (PostgreSQL → Redis queue reconcile) |
| `WORKER_CONCURRENCY` | `2` (increase only after queue depth metrics are stable) |

## Rollout: `NOTIFICATION_INLINE_DELIVERY`

1. Deploy API + worker with migrations applied; keep `NOTIFICATION_INLINE_DELIVERY=true`.
2. Confirm outbox runner drains rows; no duplicate `notification:new` emits.
3. Set `NOTIFICATION_INLINE_DELIVERY=false` on **all** API instances and restart.
4. Restart worker; verify `reconcileQueuedPushJobsFromPostgres` metrics in logs after Redis flush drill.

## Health and metrics

- API: existing HTTP health + Redis ping for Socket adapter.
- Worker: structured logs for `push queue reconcile complete`, `push job processed`, `push job rescheduled`, `push job dead-lettered`.
- PostgreSQL: `push_delivery_jobs` counts by `status`; outbox backlog by `status`.

## Rollback

1. Re-enable `NOTIFICATION_INLINE_DELIVERY=true` on API if outbox path misbehaves (temporary compat).
2. Scale worker to `0` to stop push sends (in-app outbox may continue).
3. Revert application images to previous release tag.
4. **Do not** roll back migrations `0024`–`0028` in production without a DBA plan (additive columns only).

```bash
# Example rollback (replace image tag / compose files for your environment)
kubectl rollout undo deployment/mmk-api
kubectl rollout undo deployment/mmk-worker
```

## Staging acceptance test plan

**Prerequisites:** 2 API instances, 1 Redis, PostgreSQL, 1 push worker, staging `FCM_*`, one Android NDK dev build, iOS dev build if APNs configured.

| # | Scenario | Evidence required |
| --- | --- | --- |
| 1 | Notification created and persisted | DB `notifications` + `notification_recipients` row ids |
| 2 | In-app delivery (active device) | Client ack + delivery row `acknowledged` |
| 3 | Push delivery (inactive device) | FCM log + `push_delivery_jobs.status=sent` |
| 4 | Multiple devices | Per-device delivery rows |
| 5 | Cross-instance acknowledgement | Ack on API B clears waiter on API A |
| 6 | Ack timeout → push fallback | Delivery row `ACK_TIMEOUT`, push job created |
| 7 | Worker kill during processing | Job returns after lease expiry |
| 8 | Worker restart + lease recovery | Stale `processing` → `queued` in PG + Redis |
| 9 | Redis flush + PG reconcile | All eligible `queued` jobs back in `mmk:push:ready` |
| 10 | Priority ordering | Critical/high before low in worker logs |
| 11 | Sensitive push privacy on lock screen | Generic CUSTOM/attendance copy on device |
| 12 | Duplicate delivery behavior | Document at-least-once FCM behavior |
| 13 | Dead-letter handling | `status=dead` + Redis `mmk:push:dead` |

### Unexecuted in automated CI (requires staging)

Items 1–13 above require real devices, staging Firebase, and multi-instance deployment. Record pass/fail in your change ticket; **do not treat this markdown checklist as passed by default**.

## Automated regression (local / CI)

```bash
bun --cwd server db:test:prepare
export POSTGRES_URL=postgresql://schoolerp:schoolerp_dev_password@127.0.0.1:5432/schoolerp_test
export REDIS_URL=redis://127.0.0.1:6379

bun --cwd server test src/features/realtime/notifications/
bun --cwd server test src/features/realtime/notifications/delivery-ack-coordination.integration.test.ts
bun --cwd server test src/realtime/presence/redis-presence.integration.test.ts
bun --cwd worker test src/queue/push-claim.integration.test.ts
bun --cwd worker test src/queue/push-queue-reconcile.integration.test.ts
bun --cwd worker test src/queue/push-job-lifecycle.test.ts
bun --cwd worker test src/push/provider.test.ts
```

Set `SKIP_REDIS_INTEGRATION=true` only when Redis is intentionally unavailable (not for Phase B sign-off).

## Phase B.1 design notes

### PostgreSQL → Redis reconciliation

- Scans `push_delivery_jobs` with `status = 'queued'` in primary-key batches.
- Skips rows already present in `mmk:push:ready` or `mmk:push:processing`.
- Restores payload + `ZADD NX` with `pushQueueScore(priority, availableAtMs)` from stored payload (fallback: `updated_at`).
- Uses Redis lock `mmk:push:reconcile:lock` so one worker reconciles at a time.
- Runs at worker startup and every `PUSH_RECONCILE_INTERVAL_MS`.

### Custom notification privacy

- `CUSTOM` push uses **generic** lock-screen copy unless server sets `pushSurfacePolicy: approved_non_sensitive` on `createNotificationsTransactional`.
- Client metadata keys `pushSurfacePolicy` / `lockScreenSafe` are stripped on create; stored policy is server-authored only.
- Full title/body remain in the authenticated in-app inbox.

### FCM accepted, database update failed

- On FCM success with failed PostgreSQL `sent` update, worker stores `mmk:push:provider-accepted:{jobId}` (24h TTL).
- Retry attempts **finalize PostgreSQL only** (no second FCM send) while the durable acceptance record exists.
- `persistPushJobSent` does not overwrite rows already `sent`.
- **At-least-once** FCM delivery may duplicate if the worker crashes before the acceptance record is written.