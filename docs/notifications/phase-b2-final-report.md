# Phase B.2 — Final report

**Staging acceptance:** Still **0/13** executed on a real staging stack (see `phase-b1-staging-acceptance-results.md`).  
**Production approval:** **Not granted.**

## 1. Files created and modified

| Path | Purpose |
| --- | --- |
| `server/.../push-surface-allowlist.ts` | Centralized detailed-push allowlist |
| `server/.../push-surface-allowlist.test.ts` | Allowlist unit tests |
| `server/src/config/fcm-env.ts` | FCM + legacy FIREBASE_* resolution |
| `server/src/config/fcm-env.test.ts` | Config tests |
| `worker/src/config/fcm-env.ts` | Worker copy + alias |
| `worker/src/config/fcm-env.test.ts` | Worker config tests |
| `worker/src/queue/push-job-lifecycle.ts` | PG `provider_accepted_at` + Redis cache |
| `worker/src/queue/push-job-lifecycle.test.ts` | Provider acceptance tests |
| `server/src/db/migrations/0029_push_provider_accepted_at.sql` | Migration |
| `scripts/notifications/staging-acceptance-checklist.ts` | STG-01..14 printer |
| `scripts/notifications/staging-readiness.ts` | Readiness probe |
| `docs/notifications/phase-b2-staging-runbook.md` | Staging runbook |
| Updated: `notification-create.service.ts`, `notifications.service.ts`, `env.ts`, `provider.ts`, `.env.example` files |

## 2. Database migrations

**0029** — `push_delivery_jobs.provider_accepted_at` (timestamptz) + partial index for pending acceptance recovery.

Apply: `bun --cwd server db:migrate`

## 3. Privacy allowlist

- `resolveAuthoritativePushSurfacePolicy()` — single gate at create time.
- `DETAILED_PUSH_NOTIFICATION_TYPES` — explicit typed notifications (empty by default; CUSTOM excluded).
- `DETAILED_PUSH_SOURCE_MODULES` — e.g. `system:operational-maintenance` for detailed CUSTOM push.
- Removed direct `pushSurfacePolicy` from create input; replaced with `detailedPushSourceModule` validated against allowlist.
- Client metadata `pushSurfacePolicy` still stripped.

## 4. Durable FCM acceptance recovery

- On FCM success: `recordProviderAcceptanceDurable()` writes `provider_message_id` + `provider_accepted_at` in PostgreSQL, then Redis cache.
- Recovery reads **PostgreSQL first**, then Redis.
- `persistPushJobSent` does not overwrite `sent` rows.
- **At-least-once** FCM still applies if crash occurs before PG acceptance write.

## 5. Firebase environment configuration

- Canonical: `FCM_*`.
- Legacy: `FIREBASE_*` (worker + server `loadEnv` via `applyFcmCredentialAliases`; `FCM_*` wins).
- Missing credentials + `PUSH_PROVIDER=fcm` → permanent push failure (existing provider behavior).

## 6. Staging runbook

`docs/notifications/phase-b2-staging-runbook.md`

## 7. Checklist script

```bash
bun run notifications:staging-checklist
```

Prints STG-01..14 with empty RESULT/EVIDENCE fields.

## 8. Readiness checker

```bash
MMK_ROLE=api bun run notifications:staging-readiness
MMK_ROLE=worker bun run notifications:staging-readiness
```

Never prints secrets; exit code 1 when blockers exist.

## 9. Test results (2026-11-30, local `schoolerp_test` + Redis)

| Suite | Pass | Fail |
| --- | ---: | ---: |
| Server notifications + `fcm-env.test.ts` | **48** | 0 |
| Worker queue + `fcm-env.test.ts` + provider | **16** | 0 |
| **Total** | **64** | 0 |

Migration **0029** applied via `bun --cwd server db:migrate` on test DB before provider-acceptance tests.

## 10. Remaining staging requirements

- Provision 2× API + worker + staging Firebase.
- Execute STG-01..14 with human evidence.
- Complete inline→outbox cutover (STG-14).
- Physical device lock-screen check (STG-11).

Phase C not started.