# Fee ledger and collections

## Ledger

`fee_ledger_entries`: assignment (+), concession (−), payment (−). Balances on assignments are reconciled after each financial event.

Corrections use adjustments/reversals, not deletes.

## Collections

- **Dues** — active assignments with derived status (unpaid, partially paid, paid, overdue, waived).
- **Offline** — admin-recorded success payments only (online success requires provider verification).
- **Summary** — assigned/concession/payable/collected/outstanding from assignments; period payment totals from `status = success` only.