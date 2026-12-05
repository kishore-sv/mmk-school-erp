# MMK School mobile application

The mobile package (`mobile/`) is a single Expo app for all schools. Teachers, students, and parents sign in on one unified login screen with **school code + role + username + password**.

## Stack

| Area | Technology |
| --- | --- |
| Framework | Expo SDK 58 + React Native |
| Routing | Expo Router (`mobile/app/`) |
| Styling | NativeWind 5 (`mobile/global.css`) |
| Components | `@gluestack-ui/core` (provider shell) |
| Icons | `@expo/vector-icons` |
| Session storage | `expo-secure-store` (never AsyncStorage for tokens) |
| Payments | `react-native-webview` modal → web Portal fees (no native checkout) |

Theme colors are mapped from `portal/app/globals.css` into `mobile/global.css`.

## API base

Set `EXPO_PUBLIC_API_BASE_URL` in `mobile/.env` (see `mobile/.env.example`). Expo inlines `EXPO_PUBLIC_*` at bundle time. Restart Metro after changing `.env`.

For local development, point mobile at the **same API** as the portal web proxy (`portal` → `API_PROXY_TARGET`, usually `http://127.0.0.1:4000`). If mobile still uses `https://api.mmkerp.com` while you test `bharath-school.localhost:3002`, fee API calls can fail until production is deployed or you align the URL.

All mobile calls send `x-mmk-client: mobile`. Authenticated calls also send `Authorization: Bearer <accessToken>` and `x-mmk-school-code: <code>`.

## Backend endpoints (mobile)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/v1/mobile/schools/:schoolCode` | Resolve school name/logo; validates active tenant |
| `POST` | `/v1/mobile/portal/auth/login` | Login; returns tokens in JSON body |
| `POST` | `/v1/mobile/portal/auth/refresh` | Rotate session with refresh token |
| `POST` | `/v1/mobile/portal/auth/logout` | Revoke refresh token |
| `GET` | `/v1/mobile/portal/auth/me` | Current user |
| `POST` | `/v1/mobile/portal/auth/select-child` | Parent child switch |
| `POST` | `/v1/mobile/portal/auth/payment-handoff` | Returns a one-time URL on the **public API** host |
| `GET` | `/v1/mobile/portal/auth/payment-handoff/:token` | WebView entry; HTTP redirect to `{school-code}` portal handoff |
| `GET` | `/v1/mobile/portal/fees/obligations` | Fee balances for selected child (parent) or signed-in student |
| `GET` | `/v1/school/portal/auth/mobile-handoff/:token` | Portal host; sets cookies → `/parent/fees` or `/student/fees` |

School codes match web tenant subdomains (`vphs.localhost:3002` → code `vphs`).

## Expo Router map

```
app/
  index.tsx                 # session bootstrap → login or role home
  (auth)/login.tsx          # unified login
  (teacher)/(tabs)/…        # teacher bottom tabs + stack screens
  (student)/(tabs)/…
  (parent)/(tabs)/…
  modals/fee-payment.tsx    # WebView payment modal
```

Default navigation headers are hidden; screen titles are set in custom headers.

## Role navigation (mirrors `portal/lib/navigation.tsx`)

- **Teacher tabs:** Dashboard, Timetable, Classes, Attendance, Settings (+ diary, marks, communication via Settings)
- **Student tabs:** Dashboard, Timetable, Attendance, Fees, Settings (+ exams, profile, diary, calendar, notifications via stack)
- **Parent tabs:** Dashboard, Timetable, Attendance, Fees, Settings (+ child profile, exams, leave, etc.)

## Parent child switching

`ChildSwitcher` calls `POST /v1/mobile/portal/auth/select-child` and updates SecureStore session. Only children returned from login/`/me` are selectable.

## Fee payments

Native fields never collect payment credentials. **Pay fees** calls `POST /v1/mobile/portal/auth/payment-handoff`; the JSON `url` is the school portal handoff (e.g. `https://bharath-school.mmkerp.com/api/v1/school/portal/auth/mobile-handoff/:token`). The WebView loads that host; the portal sets cookies and redirects to `/parent/fees` or `/student/fees`. The app never configures per-school hostnames—only `EXPO_PUBLIC_API_BASE_URL` for API calls.

An optional API redirect exists at `GET /v1/mobile/portal/auth/payment-handoff/:token` (same token) for bookmarks; production fees flow uses the portal URL from POST.

**Local API + physical device:** default dev handoff uses `http://{school}.localhost:3002`, which phones cannot reach. On the **server**, set `SCHOOL_PORTAL_PUBLIC_BASE_DOMAIN=mmkerp.com` (same suffix as `SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN`) so handoff links use `https://bharath-school.mmkerp.com/...` while `EXPO_PUBLIC_API_BASE_URL` stays ngrok/LAN.

The **Fees** tab loads obligations from `GET /v1/mobile/portal/fees/obligations`. Checkout runs on the web portal (`POST /fees/payments/online` + Paytm CheckoutJS).

## Notifications

See `docs/mobile/notifications.md`. `services/notifications/notification-service.ts` is a stub for future Expo push integration.

## Build size

Release APK/IPA sizes were **not measured** in this milestone (no EAS production build run in CI). The 5 MB target depends on production bundling, Hermes, and asset pruning; run `eas build --profile production` and record artifact sizes before claiming compliance.

## Session lifecycle

1. **Login** persists `accessToken`, `refreshToken`, and `absoluteExpiresAt` in SecureStore.
2. **`AuthProvider`** boots with `status: initializing` and does not send users to login until restore finishes.
3. **`mobileApi`** attaches bearer tokens, retries once after a shared refresh on HTTP 401, and skips refresh for login/refresh/logout paths.
4. **Transient failures** during restore (timeouts / 5xx) keep the stored session; only `INVALID_SESSION` / HTTP 401 clears credentials.
5. **Foreground** (`AppState` → `active`) proactively refreshes when the access JWT is within 60s of expiry.
6. **Realtime** sockets reconnect with the latest access token after refresh.

Auth states: `initializing` | `authenticated` | `unauthenticated` | `refreshing`.

## Security notes

- Tokens only in SecureStore
- School lookup is rate limited on the API
- WebView URL allowlist: `*.mmkerp.com` and `*.localhost` only
- Handoff tokens are single-use in Redis (120s TTL)
- Role routes guarded client-side; authorization remains on the API