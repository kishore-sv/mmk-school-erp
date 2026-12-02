# Notifications

| Phase | Document |
| --- | --- |
| A — schema, registry, APIs | [phase-a-core.md](./phase-a-core.md) |
| B — delivery, presence, FCM, reliability | [phase-b-delivery.md](./phase-b-delivery.md) |
| Academic & attendance templates | [academic-attendance-notification-templates.md](./academic-attendance-notification-templates.md) |

Real-time transport overview: [../realtime/README.md](../realtime/README.md).

## Phase B status

Phase B covers transactional outbox delivery, Redis presence, multi-instance acknowledgement, push worker leases, and privacy-safe FCM surfaces. Production sign-off requires:

- PostgreSQL migration applied (`0028_push_priority_provider` and earlier).
- Redis available to all API instances and workers.
- Staging rollout per [phase-b-delivery.md](./phase-b-delivery.md#inline--outbox-rollout-mandatory-order).
- Integration tests passing with live Redis (not mocks-only).

Mobile client requirements: [../mobile/notifications.md](../mobile/notifications.md).