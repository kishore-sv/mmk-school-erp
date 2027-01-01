# MMK Driver App

Expo app for school bus drivers (`drivers-app`).

## Setup

1. Set `EXPO_PUBLIC_API_BASE_URL` to your MMK API origin.
2. Install dependencies: `bun install` in `drivers-app/`.
3. Background GPS requires a **development build** (not Expo Go). Configure location permissions in `app.json` before `eas build`.

## Auth

Login with **school code**, **10-digit mobile**, and **password** provisioned from School Admin → Transport → Routes (driver portal login).

API: `/v1/mobile/driver/auth/*` and `/v1/mobile/driver/*` (requires `transport_vehicle_tracking` entitlement).