# Paytm integration

## Scope

First provider adapter for MMK School ERP. Uses Paytm staging/production gateway URLs based on school configuration.

## Server flow

1. Resolve school and **active, verified** Paytm config.
2. Decrypt merchant key only inside provider services.
3. Create internal `fee_payments` row (`initiated`/`pending`) with unique `internal_order_id`.
4. Call Paytm initiate transaction API with server-calculated amount (paise → INR string).
5. Webhook/callback: `POST /v1/school/fees/webhooks/paytm/callback` (tenant host required, no CSRF).
6. Verify checksum/signature; query status API before marking `success`.
7. On success: allocate payment, append ledger, generate receipt (idempotent on duplicate callbacks).

## Security

- Never trust browser redirect or client-reported amount.
- Duplicate provider transaction IDs must not double-allocate.

## Not production-ready until

- Merchant MID/key from Paytm onboarding.
- Successful staging callback and status reconciliation tests per school.

Refunds are deferred; original payments remain immutable.