# Mobile - in-app and push notifications

## In-app (implemented foundation)

- REST: `GET /v1/mobile/portal/realtime/notifications`, unread count, mark read.
- Socket.IO: connect via `services/realtime/socket-client.ts` with `auth.app = mobile`, Bearer token, and school code (wired from `AuthProvider`).
- `services/notifications/notification-service.ts` loads real data; empty list when none exist.

## Push (foundation only)

- `expo-notifications` is installed. Device token registration API: `POST /v1/mobile/portal/realtime/push-tokens`.
- Server enqueues `push_delivery_jobs` processed by the existing worker (`worker/src/queue/push-worker.ts`).
- Configure `PUSH_PROVIDER` / `FCM_*` on server and worker for production; never embed FCM credentials in the mobile app.

## UI rules

No Sonner. Use native feedback patterns per `docs/ui-conventions.md`.