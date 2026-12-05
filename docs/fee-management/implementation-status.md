# Fee management - implementation status

## Implemented

- Database migration `0019_fee_management.sql` with partial unique index on one **active** assignment per enrollment.
- Fee heads CRUD (archive/deactivate; no hard delete when referenced).
- Class/section fee structures with items, one-time vs installments, versioning when assignments exist.
- Copy fee structures across years/classes/sections (`skip` / `replace` / `cancel` conflict modes).
- Student fee assignment (preview, bulk by section, optional fee opt-in, duplicate active prevention).
- Concessions (fixed, percentage, waiver) with ledger entries.
- Student dues listing with payment status derivation.
- Offline payments (cash/cheque/bank transfer/other) with atomic allocation, ledger, receipt.
- Payment transaction listing (excludes non-success from collection totals).
- Collection summary metrics by academic year.
- Paytm provider configuration (AES-256-GCM encrypted secrets), verify, activate, order creation, webhook callback with checksum verification and idempotency.
- School Admin UI on two pages with internal tabs; Paytm logo at `school-admin/public/payment-providers/paytm-pg.png`.
- Unit tests: `money.test.ts`, `secret-encryption.test.ts`, integration `fee.test.ts` (requires Postgres test DB).

## Partially implemented

- **Online Paytm checkout in School Admin** - admin can initiate test orders; full parent/student checkout lives in future portals.
- **Late fee policy** - JSON field on structures; automated late-fee ledger generation not enabled without explicit policy use.
- **Refunds** - schema and status enums exist; Paytm refund flow deferred until merchant credentials and production testing.
- **PDF receipts** - receipt is structured JSON snapshot; print HTML/PDF pipeline not added (no existing PDF service in server).

## Deferred

- PhonePe and Cashfree adapters (provider registry stub only).
- Student/Parent portal frontends.
- Email/SMS/WhatsApp payment notifications.
- Multi-active payment provider routing.

## Production requirements

- Set `FEE_CREDENTIAL_ENCRYPTION_KEY` (32-byte hex or base64) in server environment **outside** PostgreSQL. Server refuses to start in production without it; saves return `503 FEE_CREDENTIALS_NOT_CONFIGURED` if the key is missing.
- Parent mobile: `GET /v1/mobile/portal/fees/obligations` returns active-year fee balances for the selected child.
- Complete Paytm merchant onboarding and verify staging/production credentials per school.
- Configure callback URL to `https://{school-admin-host}/v1/school/fees/webhooks/paytm/callback`.

Paytm is **not** production-ready until merchant verification and live transaction tests complete.