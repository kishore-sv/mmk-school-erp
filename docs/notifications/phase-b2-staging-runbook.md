# Phase B.2 — Staging deployment runbook

Repository-local staging procedure. **Not production.** Adjust hosts, secrets, and ports for your staging VPC.

## Required infrastructure

| Component | Count |
| --- | --- |
| PostgreSQL 16 | 1 |
| Redis 7 | 1 |
| API (`server`) | 2 (distinct `PORT`, shared DB + Redis) |
| Worker | 1+ |
| Firebase project (staging) | 1 |
| Android native dev build | 1 (FCM token) |
| iOS dev build | Optional (APNs via FCM) |

Local mirror (development only):

```bash
sh scripts/ensure-data-dirs.sh
docker compose up -d
```

Services: `postgres` (5432), `redis` (6379), `minio` (9000) per `docker-compose.yml`.

## PostgreSQL

1. Create staging database and role (operator-managed).
2. Copy `server/.env.example` → `server/.env`; set `POSTGRES_URL`.
3. Migrate through latest migration (**0029** `push_provider_accepted_at`):

```bash
bun --cwd server db:migrate
```

Test database (CI/local acceptance prep):

```bash
bun --cwd server db:test:prepare
```

## Redis

Set `REDIS_URL` on **both API instances and worker** to the same staging Redis.

Socket.IO adapter and notification ack coordination require shared Redis.

## Two API instances

From repository root, with different ports:

```bash
# Terminal A
PORT=4000 MMK_ROLE=api MMK_INSTANCE_ID=api-a bun --cwd server start

# Terminal B
PORT=4001 MMK_ROLE=api MMK_INSTANCE_ID=api-b bun --cwd server start
```

Each needs the same `POSTGRES_URL`, `REDIS_URL`, secrets, and notification env vars from `server/.env.example`.

## Push worker

```bash
MMK_ROLE=worker MMK_INSTANCE_ID=worker-1 bun --cwd worker start
```

Worker must share `POSTGRES_URL` and `REDIS_URL` with APIs.

## Firebase configuration

**Canonical env names:** `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`.

**Legacy aliases** on worker: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (used only when `FCM_*` empty).

- API: `PUSH_PROVIDER=console` (enqueue only).
- Worker: `PUSH_PROVIDER=fcm` + credentials.
- With `PUSH_PROVIDER=fcm` and missing credentials, push jobs dead-letter with permanent error (no infinite FCM retry).

## Required environment variables

### API (both instances)

See `server/.env.example`. Minimum for notifications:

- `POSTGRES_URL`, `REDIS_URL`
- `NOTIFICATION_OUTBOX_ENABLED=true`
- `NOTIFICATION_INLINE_DELIVERY` (start `true`, later `false`)
- `NOTIFICATION_DELIVERY_ACK_TIMEOUT_MS`, `NOTIFICATION_PRESENCE_TTL_SECONDS`
- Auth secrets (`PLATFORM_ACCESS_TOKEN_SECRET`, `SCHOOL_ACCESS_TOKEN_SECRET`, …)

### Worker

See `worker/.env.example`:

- `POSTGRES_URL`, `REDIS_URL`
- `PUSH_PROVIDER`, `FCM_*` (or legacy `FIREBASE_*`)
- `PUSH_JOB_LEASE_MS=120000`
- `PUSH_RECONCILE_INTERVAL_MS=60000`
- `WORKER_CONCURRENCY=2`

## Health checks

```bash
# Readiness (no secrets printed; exit 1 if blockers)
MMK_ROLE=api bun scripts/notifications/staging-readiness.ts
MMK_ROLE=worker bun scripts/notifications/staging-readiness.ts

# Redis
docker exec schoolerp_redis redis-cli PING

# Postgres
docker exec schoolerp_postgres pg_isready -U schoolerp -d schoolerp
```

API HTTP health: use your deployment’s existing health route (server listens on `PORT`, default 4000).

Worker: log line `worker ready` from `worker/src/index.ts`; push reconcile logs `push queue reconcile complete`.

## Deployment sequence

1. `bun --cwd server db:migrate`
2. Deploy worker + API code (staging tag).
3. Start Redis + Postgres (if not managed).
4. Start worker.
5. Start API instance A, then B.
6. Verify outbox runner with `NOTIFICATION_INLINE_DELIVERY=true`.
7. Execute STG-01..14 using checklist script (see below).
8. When outbox verified, set `NOTIFICATION_INLINE_DELIVERY=false` on **all** APIs and restart.

## Inline-to-outbox transition

Documented in `phase-b-delivery.md`:

1. Keep `NOTIFICATION_INLINE_DELIVERY=true` initially.
2. Confirm outbox drains; no duplicate `notification:new`.
3. Set `NOTIFICATION_INLINE_DELIVERY=false` on every API replica.
4. Restart worker; run Redis flush reconcile drill (STG-09).

## Android / iOS builds

Mobile app: `bun --cwd mobile start` (development). Register push token via API; use staging Firebase in native config per `mobile/.env.example`.

iOS requires APNs key in Firebase console; verify only when staging APNs is configured.

## Rollback

1. Re-enable `NOTIFICATION_INLINE_DELIVERY=true` on APIs if outbox regressions.
2. Scale worker to zero to stop push sends.
3. Redeploy previous application image/commit.
4. Do not drop migrations 0024–0029 without DBA review (additive).

```bash
# Local worker/API stop: Ctrl+C on processes
# Git rollback example (operator):
git checkout <previous-release-tag>
bun --cwd server db:migrate   # forward-only; do not downgrade schema without plan
```

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Push never sends | Worker `PUSH_PROVIDER`, FCM credentials via `staging-readiness.ts` |
| Duplicate in-app emits | `NOTIFICATION_INLINE_DELIVERY` still true on one API |
| Cross-instance ack fails | Shared `REDIS_URL`; `mmk:notif:ack:*` keys |
| Queue idle after Redis restart | Worker reconcile logs; `push_delivery_jobs` status=queued |
| CUSTOM sensitive on lock screen | `metadata.pushSurfacePolicy` must be `generic`; only `DETAILED_PUSH_SOURCE_MODULES` allowlists detailed CUSTOM push |
| FCM duplicate after crash | `provider_accepted_at` in PostgreSQL; at-least-once still possible before acceptance is persisted |

## Staging acceptance checklist

```bash
bun scripts/notifications/staging-acceptance-checklist.ts > staging-acceptance-$(date +%F).md
```

Operator fills `RESULT` and `EVIDENCE` — script never auto-passes tests.

## Automated regression (pre-staging gate)

```bash
bun --cwd server db:test:prepare
export POSTGRES_URL=postgresql://schoolerp:schoolerp_dev_password@127.0.0.1:5432/schoolerp_test
export REDIS_URL=redis://127.0.0.1:6379
bun --cwd server test src/features/realtime/notifications/
bun --cwd server test src/config/fcm-env.test.ts
bun --cwd worker test src/queue/ src/config/fcm-env.test.ts src/push/provider.test.ts
```

## Privacy allowlist operations

To allow detailed CUSTOM push for operational messages, add a module key to `DETAILED_PUSH_SOURCE_MODULES` in `push-surface-allowlist.ts` after privacy review, then pass `detailedPushSourceModule` from server-side code only.