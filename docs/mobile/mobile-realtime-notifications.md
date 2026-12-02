# Mobile real-time notifications

## Audit (pre-implementation)

### Mobile

| Area | Finding |
|------|---------|
| Expo SDK | 58.x (`expo` ~58.1), React Native 0.88 |
| Roles | Single app; `AuthProvider` + role layouts `(teacher)`, `(student)`, `(parent)` |
| Socket.IO | One client in `services/realtime/socket-client.ts`; wired from `use-auth.tsx` |
| FCM | `expo-notifications` + native token via `getDevicePushTokenAsync()` (`push-token.ts`) |
| Background presence | `suspendMobileRealtimeForBackground()` disconnects socket so server can enqueue FCM |
| In-app ack | `notification-realtime.ts` emits `notification:delivered` only when `AppState === active` (suppresses FCM while foreground) |
| Deep links | `notification-deep-link.ts`, `push-notification-navigation.ts`, action templates |
| Announcements | REST + socket events on inbox screen only (before central provider) |
| Gaps found | No global unread badge/toast; teacher had no `/notifications` route; foreground OS banners duplicated socket delivery |

### Backend (unchanged)

- Outbox: `notification.in_app.deliver` → socket → optional ack → `notification.push.enqueue`
- Push jobs: Postgres `push_delivery_jobs` + Redis queue; **worker** `runPushWorker` with `PUSH_PROVIDER=fcm`
- Present devices skipped for push when in-app delivery is `sent`/`acknowledged` (`process-push-outbox.ts`)

## Toast library

- **Selected:** `react-native-toast-message@2.5.2` (installed with `bunx expo install react-native-toast-message`)
- Custom type `portalNotification` in `components/notifications/portal-notification-toast.tsx` (top safe area, card layout, primary icon)

## Foreground behavior

1. Socket `notification:new` → `PortalInboxProvider` shows top toast (dedupe by recipient id)
2. Reconcile unread count via REST
3. `push-bootstrap.ts` disables OS banner/sound while `AppState === active` (toast only)
4. FCM received in foreground only reconciles counts (dedupe with socket)

## Background / terminated push

- Server enqueues FCM when device is not present and in-app was not **acknowledged**
- OS displays notification; JS may not run until tap
- **Requires:** native dev/production build (not Expo Go), notification permission, row in `user_device_push_tokens`, **worker running** with `PUSH_PROVIDER=fcm` and valid `FCM_*`

## Central state (independent)

- `hooks/use-portal-inbox.tsx` (`PortalInboxProvider` in root layout)
- **Notification state:** `notificationUnreadCount`, `reconcileNotifications()` — `GET /v1/mobile/portal/realtime/notifications/unread-count`
- **Announcement state:** `hasUnreadAnnouncements`, `reconcileAnnouncements()` — `GET /v1/mobile/portal/realtime/announcements/inbox/unread-count`
- Separate realtime buses: `notification-realtime.ts` vs `announcement-realtime.ts` (both attached once in `socket-client.ts`)
- Failed reconcile on one API does not reset the other state (last known value retained)

## Badges

- **Bell:** `NotificationBellButton` on dashboard header; count from unread API; 1–99 or `99+`
- **Announcements:** red dot on Settings megaphone row via `useSettingsLinksWithAnnouncementBadge`

## Reconciliation

On login, socket connect/reconnect, `app-foreground`, and realtime events:

- `GET .../notifications/unread-count`
- `GET .../announcements/inbox/unread-count`

Failed fetches do not reset counts to zero.

## Test commands

```bash
# Terminal 1 – API
cd server && bun dev

# Terminal 2 – worker (must stay running for FCM)
cd worker && bun dev

# Terminal 3 – Metro / dev client
cd mobile && bunx expo start
```

### Manual acceptance (device)

1. Foreground on dashboard → trigger notification → top toast + bell increments
2. Background app (home) → wait ~2s → trigger → native push (worker logs `push job processed`)
3. Tap push → role-aware route
4. New announcement → Settings announcements red dot
5. Mark announcement read → dot clears

## Test results (this session)

Executed locally:

- `cd mobile && bun run typecheck` — **PASS**

Not executed on physical devices in this session (no device farm): foreground/background/terminated push, iOS, per-role flows — **not claimed PASS**.

## Known limitations

- Foreground **native** push is intentionally skipped when socket delivers and ack runs; use in-app toast
- Bulk announcements process outbox serially; large sends need worker up for full FCM drain
- Worker log `worker stopped` means process exited (Ctrl+C, `bun --watch` reload) — queued pushes are not sent until worker restarts
- Teacher portal notification list was added; bell on non-dashboard screens not added (only dashboard + settings entry)

## Files touched (implementation)

- `mobile/hooks/use-portal-inbox.tsx` (new)
- `mobile/components/notifications/*` (toast, bell)
- `mobile/services/realtime/notification-realtime.ts`
- `mobile/services/notifications/push-bootstrap.ts`
- `mobile/app/_layout.tsx`, dashboard, settings (all roles)
- `mobile/app/(teacher)/notifications.tsx`, teacher layout
- `mobile/lib/notification-action-templates.ts`