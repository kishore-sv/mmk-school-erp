# Phase B.1 — Final technical report

Generated as part of Phase B.1 implementation. **Production approval requires staging acceptance evidence** (see `phase-b1-staging.md`).

## 1. Defects discovered

| ID | Summary | Severity | Status |
| --- | --- | --- | --- |
| B1-001 | Redis flush left `queued` rows only in PostgreSQL; worker could idle with no ZSET members | High | Fixed — `reconcileQueuedPushJobsFromPostgres` |
| B1-002 | `CUSTOM` notifications could expose arbitrary caller text on lock screen | High | Fixed — generic default + server-only approval flag |
| B1-003 | FCM acceptance with failed PG `sent` update could retry full send | Medium | Fixed — durable `provider-accepted` Redis record + PG-only recovery |
| B1-004 | Stale PG `processing` re-enqueue used `Date.now()` instead of preserved score | Low | Fixed — `availableAtMs` + `ZADD NX` |

No new defects filed from staging devices (staging suite not executed here).

## 2. Files modified

| File | Change |
| --- | --- |
| `worker/src/queue/push-queue-reconcile.ts` | New PG→Redis reconciliation |
| `worker/src/queue/push-job-lifecycle.ts` | FCM/DB recovery + shared process path |
| `worker/src/queue/push-worker.ts` | Reconcile loop; lifecycle integration |
| `worker/src/config/env.ts` | `PUSH_RECONCILE_INTERVAL_MS` |
| `worker/src/index.ts` | Wire reconcile interval |
| `server/src/queue/push-queue.ts` | Persist `availableAtMs` in job payload |
| `server/src/features/realtime/notifications/push-privacy.ts` | CUSTOM privacy policy |
| `server/src/features/realtime/notifications/notification-create.service.ts` | Server-controlled `pushSurfacePolicy` |
| `server/src/features/realtime/push-dispatch.ts` | Policy-aware push surface |
| `server/src/features/realtime/notifications.service.ts` | Pass `pushSurfacePolicy` on create APIs |
| Tests + docs under `docs/notifications/phase-b1-*.md` | |

## 3. Database migrations

None new in Phase B.1. Deploy **through 0028** (`0028_push_priority_provider.sql`).

## 4–6. Design summaries

See `phase-b1-staging.md` (reconciliation, privacy, FCM recovery).

## 7. Tests executed

Executed locally on 2026-11-30 with `schoolerp_test` + Redis:

| Package | Tests | Result |
| --- | --- | --- |
| `server` (`notifications/`, `notifications.test.ts`, presence, ack coordination) | **41** | 41 pass, 0 fail |
| `worker` (`src/queue/*`, `provider.test.ts`) | **9** | 9 pass, 0 fail |
| **Total automated regression** | **50** | 50 pass, 0 fail |

## 8–9. Staging configuration and acceptance

Documented in `phase-b1-staging.md`. **Execution record:** `phase-b1-staging-acceptance-results.md` (2026-11-30 attempt — **0/13 staging scenarios passed**; staging stack not available).

## 10. Remaining production risks

- FCM is **at-least-once**; duplicates possible on crash windows before provider-accepted persistence.
- Reconcile lock holder crash mid-run: next interval retries; idempotent `ZADD NX`.
- `approved_non_sensitive` CUSTOM copy is operator-controlled; misuse can still leak if approved incorrectly.
- APNs/iOS not validated unless staging credentials and device provided.

## 11. Deployment and rollback commands

```bash
# Migrate
bun --cwd server db:migrate

# Start / restart (example)
bun --cwd server start
bun --cwd worker start
```

Rollback: see `phase-b1-staging.md`.

## Requirement traceability

| Requirement | Classification |
| --- | --- |
| PG→Redis queue reconciliation | Implemented and integration-tested |
| CUSTOM privacy defaults | Implemented and unit-tested (+ create metadata tests) |
| FCM accept / DB fail recovery | Implemented and integration-tested |
| Full regression verification | Implemented — run suites above for counts |
| Staging deployment prep doc | Implemented |
| Staging acceptance (13 scenarios) | Requires staging environment |
| Phase C Announcements | Not started |