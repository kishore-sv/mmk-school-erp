# Installments and concessions

## Installments

Structure templates generate `student_fee_installment_obligations` at assignment. Partial payments update `paid_paise` and status (`partially_paid` until fully covered).

## Concessions

`student_fee_concessions` at assignment or item level. Ledger event type `concession` with negative amount (reduces payable).

Full waiver uses type `waiver`. Concession cannot exceed applicable fee; server validates.