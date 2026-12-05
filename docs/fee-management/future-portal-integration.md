# Future Student / Parent portal fee access

## Boundary

Parent and student portal web (`/parent/fees`, `/student/fees`) and mobile (native balances + WebView checkout) use the APIs below. Teachers do not access fee payments in the portal.

## Prepared backend patterns

- Payments scoped by `student_id` and `school_id`.
- Parent payments may set `payer_parent_id` when portal auth exists.
- Future endpoints should:

  1. Authenticate portal user.
  2. For parents, validate `parent_student_links` before returning or paying for a child.
  3. Calculate payable amount server-side from assignments/installments.
  4. Initiate online payment via active provider without exposing merchant secrets.

See `portal-fees.contract.ts` in the server fees feature for documented request/response shapes.

## Portal APIs

| Method | Path | Auth |
| --- | --- | --- |
| `GET` | `/v1/school/portal/fees/obligations` | Portal session (student/parent) |
| `POST` | `/v1/school/portal/fees/payments/online` | Portal session + CSRF (web) |
| `GET` | `/v1/mobile/portal/fees/obligations` | Mobile bearer (student/parent) |

`POST /fees/payments/online` accepts `assignmentId` and optional partial `amountRupees`; amount is validated server-side against assignment balance.