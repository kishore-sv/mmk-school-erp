# Email and worker

Transactional email is sent through a provider-independent `@mmk/email` package. Business modules enqueue jobs only via `enqueueEmail` in `server/src/queue/email-queue.ts`; they never call Resend or SES directly.

## Providers

| `EMAIL_PROVIDER` | Behavior |
|------------------|----------|
| `console` | Logs a redacted preview in the worker. Job status `previewed` (not delivered). Allowed only in development/test. |
| `resend` | Sends via Resend. Job status `sent` when Resend accepts the message. Webhooks update `delivered`, `bounced`, and `complained`. |
| `ses` | Stub only - fails until AWS SES is implemented. Switch provider without changing enqueue payloads. |

## Queue and worker

Jobs are stored in `email_jobs` and queued in Redis under `mmk:email:ready` (priority ZSET + payload keys). The worker process (`worker/`) consumes jobs and calls `EmailService`.

Idempotency keys on enqueue (Postgres unique + Redis) and Resend idempotency keys on send prevent duplicate delivery when jobs retry.

## Environment variables

**Worker (sending):**

- `EMAIL_PROVIDER` - `console` \| `resend` \| `ses`
- `EMAIL_FROM` - e.g. `MMK School <notifications@notify.mmkerp.com>`
- `EMAIL_REPLY_TO` - e.g. `support@mmkerp.com`
- `RESEND_API_KEY` - required when `EMAIL_PROVIDER=resend`
- `SUPPORT_EMAIL` - footer support address in templates

**API server (webhooks):**

- `RESEND_WEBHOOK_SECRET` - required in production when using Resend (signature verification)
- Webhook URL: `POST https://www.mmkerp.com/v1/webhooks/resend`

## Resend setup (outside the repo)

1. Verify sending domain (e.g. `notify.mmkerp.com`) in Resend.
2. Create a **sending-only** API key restricted to that domain.
3. Add webhook endpoint for `email.sent`, `email.delivered`, `email.bounced`, `email.complained`, `email.failed`, `email.delivery_delayed`.
4. Store the webhook signing secret in `RESEND_WEBHOOK_SECRET`.

## Testing a real email

1. Set worker env: `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`.
2. Run `bun run infra:up`, `bun --cwd server run db:migrate`, `bun run dev:server`, `bun run dev:worker`.
3. Trigger a flow (password reset, school welcome, admission OTP).
4. Confirm `email_jobs.status` moves to `sent`, then `delivered` after webhook (use Resend dashboard or test addresses like `delivered@resend.dev`).

## Future AWS SES

Set `EMAIL_PROVIDER=ses` and implement `AwsSesEmailProvider` in `packages/email` (same `EmailService` / worker path). No changes to business modules or queue payloads.

Local commands:

```bash
bun run infra:up
bun --cwd server run db:migrate
bun run dev:server
bun run dev:worker
```