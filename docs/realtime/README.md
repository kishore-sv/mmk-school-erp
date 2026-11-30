# Real-time infrastructure (Socket.IO + Redis)

MMK School ERP uses one shared Socket.IO server on the Express API (`server/`). All clients connect to the same infrastructure:

| Client | Auth handshake `auth.app` | Session proof |
| --- | --- | --- |
| Platform Admin | `platform_admin` | HttpOnly access cookie |
| School Admin | `school_admin` | HttpOnly access cookie + school host |
| Portal (web) | `portal` | HttpOnly access cookie + portal host |
| Mobile (Expo) | `mobile` | `Bearer` access token + `schoolCode` |

PostgreSQL is the source of truth for chat messages, in-app notifications, announcements, and push device tokens. Socket.IO and Redis Pub/Sub provide live delivery only.

## Architecture

```mermaid
flowchart LR
  subgraph clients [Clients]
    PA[Platform Admin]
    SA[School Admin]
    PO[Portal]
    MO[Mobile]
  end
  subgraph api [API server]
    HTTP[Express HTTP]
    SIO[Socket.IO]
  end
  subgraph data [Data plane]
    PG[(PostgreSQL)]
    RD[(Redis)]
    WK[Worker]
  end
  PA --> HTTP
  SA --> HTTP
  PO --> HTTP
  MO --> HTTP
  PA --> SIO
  SA --> SIO
  PO --> SIO
  MO --> SIO
  SIO --> RD
  HTTP --> PG
  WK --> RD
  WK --> PG
```

## Room naming (server-controlled)

- `school:{schoolId}:user:{userId}`
- `school:{schoolId}:notifications`
- `school:{schoolId}:announcements`
- `school:{schoolId}:chat:conversation:{conversationId}`
- `platform:user:{userId}`
- `platform:notifications`

Clients cannot join arbitrary rooms. Chat conversation rooms are joined only after the server verifies conversation membership.

## Event protocol

Canonical definitions: `server/src/realtime/protocol.ts` (mirrored in each app under `lib/realtime/protocol.ts`).

Key events: `connection:ready`, `notification:new`, `notification:unread-count`, `chat:message:send`, `chat:message:new`, `announcement:updated`.

## REST synchronization

After reconnect, clients must sync from REST:

| Resource | Endpoint |
| --- | --- |
| Notifications | `GET /v1/school/realtime/notifications` (school/portal/mobile) |
| Chat | `GET /v1/school/realtime/chat/conversations` |
| Announcements | `GET /v1/school/realtime/announcements` |

## Redis adapter

`@socket.io/redis-adapter` uses dedicated `redis` package pub/sub clients (`server/src/realtime/redis-adapter.ts`), separate from Bun `RedisClient` used for email/push job queues.

## Horizontal scaling

- Enable Redis adapter (required in production).
- Terminate WebSockets at the load balancer with idle timeout greater than Socket.IO ping interval.
- Sticky sessions recommended when polling transport is enabled.
- Graceful deploy: API calls `shutdownRealtime()` on `SIGTERM`.

## Push notifications

Device tokens: `user_device_push_tokens`, `platform_push_tokens`. Delivery jobs: `push_delivery_jobs` via `mmk:push:*` Redis keys in the existing worker (`worker/src/queue/push-worker.ts`). Default provider is `console`; configure FCM in server/worker env for production.

## Notifications (Phase A)

Normalized tables, registry, and transactional create APIs are documented in [`docs/notifications/phase-a-core.md`](../notifications/phase-a-core.md). Socket delivery still uses the existing emit path until Phase B outbox workers are added.

## Out of scope (later phases)

Notification business triggers, announcement audience/publishing rules, and FCM production credentials are not implemented yet.

## Local development

1. `bun run infra:up` (Postgres + Redis)
2. `bun run dev:server` and `bun run dev:worker`
3. Start a web app; Socket.IO is proxied via Next.js rewrites to `/socket.io` on the API port.

## Tests

```bash
bun --cwd server test src/features/realtime/realtime.test.ts
```