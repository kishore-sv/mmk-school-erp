# Mobile - in-app and push notifications

## In-app (implemented foundation)

- REST: `GET /v1/mobile/portal/realtime/notifications`, unread count, mark read.
- Socket.IO: connect via `services/realtime/socket-client.ts` with `auth.app = mobile`, Bearer token, and school code (wired from `AuthProvider`).
- `services/notifications/notification-service.ts` loads real data; empty list when none exist.

## Push (runtime integration)

- `expo-notifications` is installed. Device token registration API: `POST /v1/mobile/portal/realtime/push-tokens`.
- Server enqueues `push_delivery_jobs` processed by the existing worker (`worker/src/queue/push-worker.ts`).
- Configure `PUSH_PROVIDER` / `FCM_*` on the worker for production; never embed FCM credentials in the mobile app.
- **Native build required:** use `getDevicePushTokenAsync()` via `services/notifications/push-token.ts`. Expo Go returns Expo push tokens and is not supported for FCM delivery.
- Android: configure FCM in EAS / `google-services.json`. iOS: enable push capability and APNs.
- Stable `deviceId` from `expo-secure-store` is sent on Socket.IO `auth.deviceId` and push registration.
- `AuthProvider` registers push tokens on login and deactivates on logout; realtime client sends `presence:heartbeat` and `notification:delivered` acks on `notification:new`.
- Push notification title/body on the lock screen may be generic for sensitive school alerts (attendance, fees, etc.); announcements and other non-sensitive types show rendered copy from `notification-registry.ts`.
- Tapping a push notification uses FCM `data` (`mobileActionHref`, `actionKey`, `actionParams`) and `mobile/lib/notification-action-templates.ts` for routing (same action keys as the web registry).

## Native build checklist

- EAS development or production build (not Expo Go).
- FCM (Android) / APNs (iOS) configured per Expo docs for SDK 58.
- Worker `PUSH_PROVIDER=fcm` with `FCM_*` secrets on the server worker only.

## UI rules

No Sonner. Use native feedback patterns per `docs/ui-conventions.md`.