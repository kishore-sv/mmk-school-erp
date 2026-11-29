# Receipts and refunds

## Receipts

Issued on successful offline recording or verified online payment. `receipt_number` from `school_fee_receipt_counters`. `snapshot` JSON stores school/student/payment breakdown at generation time.

Original receipts are retained after refunds.

## Refunds

Schema supports refund payment statuses; automated Paytm refund initiation is **deferred**. Use adjustment ledger entries if manual reconciliation is required until refund adapter ships.