# Platform Admin authentication

There is no signup page and no signup API.

## Endpoints

- `POST /v1/platform/auth/login`
- `POST /v1/platform/auth/refresh`
- `POST /v1/platform/auth/logout`
- `GET /v1/platform/auth/me`
- `POST /v1/platform/auth/change-password`
- `POST /v1/platform/auth/forgot-password`
- `POST /v1/platform/auth/verify-reset-otp`
- `POST /v1/platform/auth/resend-reset-otp`
- `POST /v1/platform/auth/reset-password`

Login and refresh require an `Origin` listed in `CORS_ORIGINS`. Refresh, logout, password change, and school mutations also require the `x-csrf-token` header to match the `mmk_platform_csrf` cookie. Login does not require that header because the cookie does not exist yet.

Unknown email, wrong password, and disabled accounts return the same message: "The email or password is incorrect." When `PLATFORM_LOGIN_RATE_LIMIT_ENABLED` is true, failed sign-in attempts for the same email and IP are counted in PostgreSQL (`platform_admin_login_attempts`, not Redis). Exceeding `PLATFORM_LOGIN_ATTEMPT_LIMIT` inside `PLATFORM_LOGIN_ATTEMPT_WINDOW_SECONDS` (default 120 seconds) returns HTTP 429. Rate limiting is off in development unless `PLATFORM_LOGIN_RATE_LIMIT_ENABLED=true`. Forgot-password requests do not count toward the login limit.

## Cookies

| Cookie | HttpOnly | Lifetime |
| --- | --- | --- |
| `mmk_platform_access` | yes | `ACCESS_TOKEN_TTL_SECONDS` (default 600 s) |
| `mmk_platform_refresh` | yes | Remaining absolute session time (default cap 12 h) |
| `mmk_platform_csrf` | no | Same as refresh cookie |
| `mmk_platform_reset` | yes | 10 minutes |

`SameSite=Lax`. `Secure` is added when `NODE_ENV=production`. Tokens are not written to `localStorage` or `sessionStorage`.

The access token is an HMAC-SHA256 JWT signed with `PLATFORM_ACCESS_TOKEN_SECRET`. It carries the administrator id, session id, token-family id, and whether a password change is required. The refresh token is random. Only its HMAC-SHA256 hash is stored.

Refresh rotates the refresh token inside the same family. Presenting a revoked token revokes the rest of that family. Logout revokes the session even when the access token has expired, as long as the refresh cookie and CSRF header are valid.

Passwords are hashed with Argon2id through `Bun.password.hash` (`memoryCost` 19456, `timeCost` 2). A password must be 8 to 128 characters and include a letter and a number. The last five hashes are kept in `platform_admin_password_history`. Changing the password revokes existing sessions and issues a new one.

The seeded account has `must_change_password = true`. School and dashboard APIs return HTTP 403 `PASSWORD_CHANGE_REQUIRED` until it is changed. The middleware sends that session to `/account/password`.

## Seed

```env
PLATFORM_ADMIN_SEED_EMAIL=mmkerp@gmail.com
PLATFORM_ADMIN_SEED_PASSWORD=
PLATFORM_ADMIN_SEED_NAME=MMK Platform Administrator
```

`bun --cwd server run db:seed` refuses to run without the email and password. In production it also requires `PLATFORM_ADMIN_SEED_CONFIRM=yes`. The script does not print the password or hash. If the email already belongs to an active administrator and the seed password does not match the stored hash, the script replaces the hash and clears the required password change. If the password already matches, it leaves the account unchanged. If that account is disabled or archived, the script fails.

## MFA

Multi-factor authentication is a required future control. It is not implemented, and login does not claim that a second factor was checked.

The login page links to `/forgot-password`. A reset request always returns the same message, whether or not the email exists. A matching active account receives a six-digit code by email. The code is stored only as an HMAC, expires with `OTP_TTL_SECONDS`, and is limited by `OTP_MAX_ATTEMPTS`. Verifying the code sets the HttpOnly `mmk_platform_reset` cookie. Saving the new password consumes that cookie, revokes existing sessions, and signs the administrator in. The code is not written to `email_jobs.payload`. In development the worker may log it; production email jobs do not include it.
