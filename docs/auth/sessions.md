# Authentication sessions

## Root causes addressed (audit)

The following issues caused unexpected logouts and failed session restoration:

1. **School Admin Next.js middleware** verified only the short-lived access JWT. When the access token expired (~15 minutes) but the refresh cookie was still valid, navigation and refresh sent users to `/login` and **cleared cookies**.
2. **Platform Admin middleware** rotated sessions on edge, but **did not merge new cookies into the incoming request**. Server Components (`serverApi`) still sent the expired access cookie to the API, received HTTP 401, and redirected to `/login?reauth=1`, which **cleared the session**.
3. **Browser `api()` clients** did not retry after token expiry; only middleware helped on full page loads, not client-side fetches.
4. **Concurrent refresh** in two tabs could present a recently rotated refresh token; the backend treated that as theft and **revoked the token family**.
5. **`lastUsedAt` / idle timeout** were not enforced; only a single `expires_at` existed without a non-extending absolute cap.
6. **`serverApi`** treated every HTTP 401 as session death with no refresh attempt.

## Architecture

| Layer | Responsibility |
| --- | --- |
| Access token (JWT, HttpOnly cookie) | Short-lived; cryptographically signed; includes `sub`, `sid`, `fam`, `mcp`, tenant/school where applicable |
| Refresh token (random, HttpOnly cookie) | Long-lived; only HMAC hash stored in PostgreSQL |
| CSRF cookie (readable) | Required for refresh, logout, and mutations |
| `platform_admin_sessions` / `school_admin_sessions` | Authoritative session rows: idle expiry, absolute expiry, rotation, revocation |
| Redis | Not used for session authority in this milestone |

Web apps never store tokens in `localStorage` or `sessionStorage`.

**School portal / mobile** share `portal_sessions` rows and the same refresh rotation rules. Mobile stores bearer tokens in `expo-secure-store`; the browser portal uses HttpOnly cookies (`mmk_portal_*`).

### Portal & mobile refresh grace

When a refresh token was just rotated, a concurrent client may still present the previous refresh token (second tab, or multiple API 401s on mobile). For `SESSION_REFRESH_GRACE_SECONDS` (default 60), the server accepts that stale token and rotates from the active session in the same token family instead of revoking the family.

Mobile centralizes refresh in `mobile/services/api/client.ts` so concurrent 401s share one in-flight refresh.

## Lifetimes (configurable)

Defaults (override via server environment):

| Setting | Platform Admin | School Admin |
| --- | ---: | ---: |
| Access token | 600 s | 600 s |
| Idle timeout | 1800 s (30 min) | 43200 s (12 h) |
| Absolute session | 43200 s (12 h) | 604800 s (7 d) |
| Refresh grace (concurrent tabs) | 60 s | 60 s |

- **Idle** deadline extends on each successful refresh (sliding).
- **Absolute** deadline is set at login and never extended.
- Session is valid only when both idle and absolute deadlines are in the future.

## Refresh rotation

On refresh the server:

1. Validates refresh hash and session row
2. Applies reuse detection with a short grace window for concurrent requests
3. Revokes the current row and inserts a new row in the same token family (when rotating)
4. Issues new access, refresh, and CSRF cookies

Presenting a revoked refresh token **outside** the grace window revokes the family and requires login again.

## Domain isolation

- Platform Admin cookies are host-only on the platform admin origin.
- School Admin cookies are host-only on `{schoolCode}.admin…` (or local port split).
- Refresh and login require matching `Origin` / tenant host headers.
- Platform sessions cannot authenticate School Admin routes and vice versa.

## Next.js edge

Middleware attempts refresh when the access JWT is expired but a refresh cookie exists, **merges Set-Cookie into the request** for Server Components, and forwards rotated cookies on the response.

`serverApi` and client `api()` perform a single coordinated refresh on HTTP 401 before treating the session as ended.

## Environment variables

See `server/.env.example` for:

- `ACCESS_TOKEN_TTL_SECONDS`
- `PLATFORM_ADMIN_IDLE_TIMEOUT_SECONDS` / `PLATFORM_ADMIN_ABSOLUTE_SESSION_SECONDS`
- `SCHOOL_ADMIN_IDLE_TIMEOUT_SECONDS` / `SCHOOL_ADMIN_ABSOLUTE_SESSION_SECONDS`
- `SESSION_REFRESH_GRACE_SECONDS`
- `SESSION_REUSE_DETECTION_ENABLED`

## Testing

```bash
bun --cwd server test src/features/platform/platform.test.ts src/features/school/school.test.ts src/features/auth/session-policy.test.ts src/features/school/portal-auth/portal-auth-session.test.ts
bun --cwd server test src/features/mobile/mobile-token-utils.test.ts
```