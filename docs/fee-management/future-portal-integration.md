# Future Student / Parent portal fee access

## Boundary

No Student or Parent portal UI is built in this milestone.

## Prepared backend patterns

- Payments scoped by `student_id` and `school_id`.
- Parent payments may set `payer_parent_id` when portal auth exists.
- Future endpoints should:

  1. Authenticate portal user.
  2. For parents, validate `parent_student_links` before returning or paying for a child.
  3. Calculate payable amount server-side from assignments/installments.
  4. Initiate online payment via active provider without exposing merchant secrets.

See `portal-fees.contract.ts` in the server fees feature for documented request/response shapes.

## Online payment initiation (future)

`POST /fees/payments/online` (school admin today; same service for portal with different auth middleware later) accepts `assignmentId` and optional partial `amountRupees`.