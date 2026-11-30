#!/usr/bin/env bun
/**
 * Prints the Phase B.1 staging acceptance checklist for human operators.
 * Does not auto-pass any scenario.
 */

type Scenario = {
  id: string
  description: string
  preconditions: string
  evidenceRequired: string
}

const SCENARIOS: Scenario[] = [
  {
    id: "STG-01",
    description: "Notification created and persisted",
    preconditions: "Staging API + PostgreSQL migrated through 0029",
    evidenceRequired: "SQL: notifications.id, notification_recipients.id, outbox/delivery rows",
  },
  {
    id: "STG-02",
    description: "In-app delivery to active device",
    preconditions: "Client connected; outbox or inline path per rollout",
    evidenceRequired: "Socket event + notification_deliveries.channel=in_app status acknowledged",
  },
  {
    id: "STG-03",
    description: "Push delivery to inactive device",
    preconditions: "Worker PUSH_PROVIDER=fcm; valid device token",
    evidenceRequired: "FCM delivery log + push_delivery_jobs.status=sent",
  },
  {
    id: "STG-04",
    description: "Multiple devices per recipient",
    preconditions: "≥2 active push tokens",
    evidenceRequired: "One push_delivery_jobs row per token",
  },
  {
    id: "STG-05",
    description: "Cross-instance acknowledgement",
    preconditions: "2 API instances, shared Redis",
    evidenceRequired: "Ack on B clears waiter on A; no duplicate push fallback",
  },
  {
    id: "STG-06",
    description: "Ack timeout → push fallback",
    preconditions: "Device offline for in-app; ack timeout elapsed",
    evidenceRequired: "in_app ACK_TIMEOUT; push job created",
  },
  {
    id: "STG-07",
    description: "Worker kill during processing",
    preconditions: "Job claimed in Redis processing",
    evidenceRequired: "Job reappears after PUSH_JOB_LEASE_MS",
  },
  {
    id: "STG-08",
    description: "Worker restart + lease recovery",
    preconditions: "Stale PG processing rows",
    evidenceRequired: "status→queued + Redis ready restored",
  },
  {
    id: "STG-09",
    description: "Redis flush + PostgreSQL reconcile",
    preconditions: "queued jobs in PG; FLUSH or DEL mmk:push:ready",
    evidenceRequired: "Worker log push queue reconcile; ZCARD restored",
  },
  {
    id: "STG-10",
    description: "Push priority ordering",
    preconditions: "Mixed priority jobs enqueued",
    evidenceRequired: "Worker processes high/critical before low",
  },
  {
    id: "STG-11",
    description: "Sensitive lock-screen privacy on device",
    preconditions: "Android/iOS dev build",
    evidenceRequired: "Lock screen shows generic copy for CUSTOM/attendance",
  },
  {
    id: "STG-12",
    description: "Duplicate delivery behavior documented",
    preconditions: "At-least-once scenario or acceptance recovery",
    evidenceRequired: "Operator notes duplicate count; PG provider_accepted_at if recovered",
  },
  {
    id: "STG-13",
    description: "Dead-letter handling",
    preconditions: "Permanent FCM failure or max attempts",
    evidenceRequired: "push_delivery_jobs.status=dead; mmk:push:dead if used",
  },
  {
    id: "STG-14",
    description: "Inline delivery disabled on all API instances",
    preconditions: "Outbox verified; NOTIFICATION_INLINE_DELIVERY=false on all APIs",
    evidenceRequired: "No duplicate notification:new; outbox drains",
  },
]

function printChecklist(): void {
  console.log("# MMK School ERP — Phase B.1 staging acceptance checklist")
  console.log("# Generated:", new Date().toISOString())
  console.log("# Operator: fill RESULT and EVIDENCE after each test. Do not pre-mark PASS.\n")

  for (const scenario of SCENARIOS) {
    console.log(`## ${scenario.id} — ${scenario.description}`)
    console.log(`Preconditions: ${scenario.preconditions}`)
    console.log(`Evidence required: ${scenario.evidenceRequired}`)
    console.log("RESULT: [ PASS | FAIL | NOT RUN ]")
    console.log("EVIDENCE: ")
    console.log("NOTES: ")
    console.log("")
  }
}

printChecklist()