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
- Push title/body for registry action notifications (attendance, fees, timetable, exams, etc.) match the in-app inbox (`notification-registry.ts` rendered copy). Ad-hoc `CUSTOM` notifications still use generic lock-screen copy unless server-approved as non-sensitive.
- Tapping a push notification uses FCM `data` (`mobileActionHref`, `actionKey`, `actionParams`) and `mobile/lib/notification-action-templates.ts` for routing (same action keys as the web registry).

## Native build checklist

- EAS development or production build (not Expo Go).
- FCM (Android) / APNs (iOS) configured per Expo docs for SDK 58.
- Worker `PUSH_PROVIDER=fcm` with `FCM_*` secrets on the server worker only.
- `EXPO_PUBLIC_API_BASE_URL` must be present at **EAS build** time (see `mobile/.easignore` + `mobile/.env`).
- Firebase Console → Android app → **SHA-1 / SHA-256** of the **EAS upload keystore** (`eas credentials -p android`). Add both fingerprints; release/preview APKs use a different cert than local debug.

## When push is skipped (expected)

- App **foreground** with Socket.IO connected: server may skip FCM for that `deviceId` and deliver in-app only (`process-push-outbox.ts`).
- Mobile disconnects Socket.IO in **background** and only acks in-app delivery when `AppState` is `active`, so lock-screen FCM can fire when the app is not visible.

## Verify locally

1. Worker: `PUSH_PROVIDER=fcm` + valid `FCM_*`, running with Redis/Postgres.
2. Production/dev APK (not Expo Go). Log in, allow notifications.
3. Background or kill the app, then trigger a notification from the server.
4. Confirm `user_device_push_tokens` has a row for your user after login.

## Android display

- App bootstraps `expo-notifications` handler + `default` channel (`push-bootstrap.ts`).
- Worker FCM messages set `android.notification.channelId: "default"`.

## UI rules

No Sonner. Use native feedback patterns per `docs/ui-conventions.md`.