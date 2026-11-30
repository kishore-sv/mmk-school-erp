# Phase B.1 — Staging acceptance execution record

**Execution attempt date:** 2026-11-30 (local operator environment)  
**Staging target defined in:** `phase-b1-staging.md`

## Environment discovery (preconditions)

| Prerequisite | Required | Actual | Notes |
| --- | --- | --- | --- |
| Two API instances | Yes | **No** | No staging API deployment or runbook in repo; no second `server` process started for acceptance |
| Shared PostgreSQL (staging) | Yes | **Local only** | `schoolerp_postgres` (Docker) — dev DB `schoolerp`, tests use `schoolerp_test` |
| Shared Redis (staging) | Yes | **Local only** | `schoolerp_redis` (Docker), AOF enabled in compose |
| Push worker | Yes | **Not running** | `worker/.env` present; worker not started for E2E |
| Staging Firebase (`FCM_*`) | Yes | **Not configured** | `worker/.env` defines `FIREBASE_*` keys, but worker reads `FCM_PROJECT_ID` / `FCM_CLIENT_EMAIL` / `FCM_PRIVATE_KEY` — no `PUSH_PROVIDER=fcm` keys present |
| Android native dev build | Yes | **Not available** to agent | No connected device / build executed in this session |
| iOS native dev build | If APNs | **Not available** to agent | Not configured in worker env |

**Conclusion:** The documented **staging topology was not provisioned**. Automated integration tests were re-run against local Postgres/Redis as **component evidence only**; they do **not** satisfy the staging acceptance definition (multi-API, FCM, physical devices).

**Inline delivery:** Not toggled in this session (`NOTIFICATION_INLINE_DELIVERY` unchanged in local `.env`).

---

## Supplementary component evidence (not staging pass)

| Command | Result | Maps to scenario |
| --- | --- | --- |
| `bun --cwd server test …/delivery-ack-coordination.integration.test.ts` | 3 pass | Informative for **#5** only |
| `bun --cwd worker test …/push-queue-reconcile.integration.test.ts` | 1 pass | Informative for **#9**, **#10** |
| `bun --cwd worker test …/push-claim.integration.test.ts` | 4 pass | Informative for **#7**, **#8**, **#10** |
| `bun --cwd worker test …/push-job-lifecycle.test.ts` | 2 pass | Informative for **#12** (recovery path) |

---

## Scenario results (13)

### STG-01 — Notification created and persisted

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** (staging blocked) |
| Preconditions | Authenticated API trigger; staging DB |
| Actions | N/A — no staging API instance |
| Expected | Rows in `notifications`, `notification_recipients`, outbox/deliveries |
| Actual | — |
| Evidence | — |

---

### STG-02 — In-app delivery (active device)

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** |
| Preconditions | Mobile/web client connected to Socket.IO; outbox or inline path |
| Actions | N/A |
| Expected | `notification:new`, client ack → delivery `acknowledged` |
| Actual | — |
| Evidence | — |

---

### STG-03 — Push delivery (inactive device)

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** |
| Preconditions | Staging FCM credentials; worker `PUSH_PROVIDER=fcm`; device token |
| Actions | N/A |
| Expected | FCM accept + `push_delivery_jobs.status=sent` |
| Actual | — |
| Evidence | Worker env lacks `FCM_*` / `PUSH_PROVIDER`; cannot call staging FCM |

---

### STG-04 — Multiple devices

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** |
| Preconditions | ≥2 device tokens per recipient |
| Actions | N/A |
| Expected | Per-device push jobs / delivery rows |
| Actual | — |

---

### STG-05 — Cross-instance acknowledgement

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** (staging); **component check PASS** (local integration) |
| Preconditions | 2 API + shared Redis |
| Actions (component) | `bun --cwd server test src/features/realtime/notifications/delivery-ack-coordination.integration.test.ts` |
| Expected (staging) | Ack on API B clears waiter on API A during real outbox in-app wait |
| Actual (component) | 3 tests pass: cross-instance ack, timeout, late ack |
| Evidence | Test log 2026-11-30; Redis `mmk:notif:ack:*` keys in integration harness |
| **Staging pass/fail** | **FAIL** — *not demonstrated on two running API replicas* |

---

### STG-06 — Ack timeout → push fallback

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** |
| Preconditions | In-app waiter + outbox runner + inactive device |
| Actions | N/A |
| Expected | In-app `ACK_TIMEOUT`, push job enqueued |
| Actual | — |
| Note | `delivery-ack-coordination` tests timeout in Redis only, not full outbox → push pipeline |

---

### STG-07 — Worker kill during processing

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** (staging); **component check PASS** (local) |
| Preconditions | Running worker; job in `mmk:push:processing` |
| Actions (component) | `push-claim.integration.test.ts` — lease expiry reclaim |
| Expected (staging) | Job reprocessed after `PUSH_JOB_LEASE_MS` without manual fix |
| Actual (component) | `crash after claim leaves recoverable processing entry` — pass |
| **Staging pass/fail** | **FAIL** — no live worker kill observed |

---

### STG-08 — Worker restart + lease recovery

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** (staging); **component check PASS** (local) |
| Preconditions | Stale PG `processing` + worker restart |
| Actions (component) | Claim tests + `reconcileStaleProcessingJobs` code path in worker |
| Expected | PG `processing` → `queued`, Redis `ready` restored |
| Actual | Integration tests pass lease recovery; PG stale path **not** exercised in staging |
| **Staging pass/fail** | **FAIL** |

---

### STG-09 — Redis flush + PostgreSQL reconcile

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** (staging); **component check PASS** (local) |
| Preconditions | `queued` rows in PG; flush `mmk:push:ready` |
| Actions (component) | `push-queue-reconcile.integration.test.ts` |
| Expected | Eligible jobs restored with priority scores; no duplicate ZADD |
| Actual | Test pass; log `restored: N` on reconcile |
| Evidence | Worker log sample: `push queue reconcile complete` with scanned/restored counts |
| **Staging pass/fail** | **FAIL** — flush drill not run against staging Redis with live worker |

---

### STG-10 — Priority ordering

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** (staging); **component check PASS** (local) |
| Actions (component) | `push-claim.integration.test.ts` + reconcile test score comparison |
| Expected | `high`/`critical` before `low` in worker processing |
| Actual | ZSET scores verified in tests |
| **Staging pass/fail** | **FAIL** — no worker log capture on staging |

---

### STG-11 — Sensitive lock-screen content (physical device)

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** |
| Preconditions | Android/iOS build; real FCM notification on lock screen |
| Actions | Send `CUSTOM` / `STUDENT_ABSENT` with sensitive body |
| Expected | Generic FCM title/body on lock screen; detail in-app only |
| Actual | — |
| Note | Unit tests (`push-privacy.test.ts`) pass; **not** device evidence |

---

### STG-12 — Duplicate delivery behavior

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** (device); **documented + partial component check** |
| Preconditions | FCM at-least-once; worker crash window |
| Actions (component) | `push-job-lifecycle.test.ts` — no second FCM when `provider-accepted` exists |
| Expected | Duplicates possible if acceptance marker missing; recovery avoids resend when marker present |
| Actual | Test pass for recovery path; **no** on-device duplicate measurement |
| **Staging pass/fail** | **NOT VERIFIED** |

---

### STG-13 — Dead-letter handling

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** |
| Preconditions | Permanent FCM failure or max attempts |
| Actions | N/A |
| Expected | PG `status=dead`, Redis `mmk:push:dead` LPUSH |
| Actual | — |

---

### STG-14 (extra) — Inline delivery disabled on all API instances

| Field | Value |
| --- | --- |
| **Status** | **NOT EXECUTED** |
| Preconditions | Two APIs with `NOTIFICATION_INLINE_DELIVERY=false`; outbox verified |
| Actions | Per rollout in `phase-b-delivery.md` |
| Expected | No duplicate inline Socket emits; outbox authoritative |
| Actual | Rollout not performed in this session |

---

## Code review: `approved_non_sensitive` trust model

| Check | Finding |
| --- | --- |
| HTTP API exposes `pushSurfacePolicy`? | **No** — `realtime.controller.ts` has list/read/push-token handlers only; no create-notification HTTP handler in grep scope |
| Client `metadata.pushSurfacePolicy` | **Stripped** in `createNotificationsTransactional` before persist |
| Who can set `approved_non_sensitive`? | Only callers passing `pushSurfacePolicy: "approved_non_sensitive"` on `CreateNotificationInput` / `persistAndDeliverNotification` (TypeScript server modules) |
| Formal allowlist registry? | **No** — any future server import of `createTypedNotification` could set the flag; not restricted to named modules yet |
| Push dispatch trust | Reads **stored** `metadata.pushSurfacePolicy` from DB (server-authored at create time) |

**Review verdict:** Client bypass is **prevented**; server-side misuse is **possible** without an explicit allowlist — recommend a small internal helper (e.g. `createApprovedCustomNotification`) for production callers only (follow-up, not in this acceptance run).

---

## `mmk:push:provider-accepted:{id}` durability

| Aspect | Detail |
| --- | --- |
| Storage | Redis string key, `EX=86400` (`push-job-lifecycle.ts`) |
| Not in PostgreSQL | Provider acceptance is **not** a column until `sent` update succeeds |
| Redis restart | With AOF/RDB, key may survive if persisted before restart; **not guaranteed** |
| Redis flush | Key **lost**; job may return to `queued` and **FCM may be invoked again** (at-least-once) |
| Crash window | If worker dies after FCM accept but **before** `SET` provider-accepted → duplicate risk remains |
| Mitigation gap | No PG `provider_message_id` until successful update; marker is best-effort, not durable source of truth |

---

## Summary table

| ID | Scenario | Staging status |
| --- | --- | --- |
| STG-01 | Persisted notification | NOT EXECUTED |
| STG-02 | In-app active device | NOT EXECUTED |
| STG-03 | Push inactive device | NOT EXECUTED |
| STG-04 | Multiple devices | NOT EXECUTED |
| STG-05 | Cross-instance ack | NOT EXECUTED (component tests pass) |
| STG-06 | Ack timeout → push | NOT EXECUTED |
| STG-07 | Worker kill | NOT EXECUTED (component tests pass) |
| STG-08 | Worker restart | NOT EXECUTED (component tests pass) |
| STG-09 | Redis flush reconcile | NOT EXECUTED (component tests pass) |
| STG-10 | Priority | NOT EXECUTED (component tests pass) |
| STG-11 | Lock-screen privacy | NOT EXECUTED |
| STG-12 | Duplicates | NOT VERIFIED |
| STG-13 | Dead-letter | NOT EXECUTED |
| STG-14 | Inline off (all APIs) | NOT EXECUTED |

**Staging scenarios passed:** **0 / 13**  
**Staging scenarios failed (attempted):** **0** (nothing attempted on real staging stack)  
**Blocked:** **13 / 13**

---

## Unresolved defects / gaps

| ID | Gap |
| --- | --- |
| ACC-001 | No staging deployment manifest or host for two API replicas in this repo |
| ACC-002 | Worker env naming mismatch (`FIREBASE_*` in `.env` vs `FCM_*` in code) blocks local FCM smoke |
| ACC-003 | No server-side allowlist for `approved_non_sensitive` callers |
| ACC-004 | Provider-accepted marker is Redis-only; flush/restart can lose dedupe before PG `sent` |

---

## Deployment recommendation

1. Provision staging per `phase-b1-staging.md` (2× API, Redis, PG, 1× worker, staging Firebase).
2. Fix worker secrets to `FCM_*` + `PUSH_PROVIDER=fcm` on staging worker only.
3. Execute STG-01–13 with a filled copy of this document (append evidence links/screenshots).
4. Complete inline → outbox rollout (STG-14) before production cutover.
5. Optionally add internal allowlist for `approved_non_sensitive` before high-risk CUSTOM volume.

---

## Production-readiness decision

| Decision | **NOT APPROVED FOR PRODUCTION** |
| --- | --- |
| Rationale | Zero staging acceptance scenarios executed with required topology, FCM, and devices. Automated regression (50 tests) and local component checks are necessary but **insufficient** per Phase B.1 gate. |

Phase C (Announcements) was **not** started.