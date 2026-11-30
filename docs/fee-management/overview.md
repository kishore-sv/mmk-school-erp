# Fee management overview

Fee Management is tenant-isolated school finance for configurable structures, per-student obligations, concessions, collections, receipts, and online payment providers (Paytm first).

## School Admin navigation

Only two sidebar entries:

| Route | Tabs (`?tab=`) |
| --- | --- |
| `/fee-management/structures` | `heads` · `structures` · `assignments` |
| `/fee-management/collections` | `dues` · `payments` · `providers` · `summary` |

## Concepts

- **Fee head** - reusable charge definition (not a charge by itself).
- **Fee structure** - academic year + class + section configuration with versioned items and optional installment templates.
- **Student fee assignment** - immutable snapshot of obligations for one enrollment.
- **Installment obligation** - student-level due schedule derived at assignment time.
- **Concession** - student-specific adjustment; never mutates the reusable structure.
- **Payment + allocation** - verified money applied to obligations.
- **Fee ledger** - append-only financial events (assignments +, concessions −, payments −).
- **Receipt** - JSON snapshot issued after successful offline or verified online payment.
- **Payment provider config** - per-school encrypted credentials (`FEE_CREDENTIAL_ENCRYPTION_KEY` required in production).

## Monetary values

All server amounts use **integer paise**. APIs accept `amountRupees` / `*Rupees` fields; the UI uses `school-admin/lib/money.ts` for display.

## Integrations

Uses existing academic years, grades, sections, student enrollments, school admin auth, audit logging, and tenant host resolution.

Student/Parent portal UIs are **not** implemented; see `future-portal-integration.md`.

## Status

See `implementation-status.md` for implemented vs deferred behaviour.