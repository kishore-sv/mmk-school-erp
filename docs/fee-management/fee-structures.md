# Fee structures

Scoped to **academic year + grade + section** (`fee_structures`).

- **Items** (`fee_structure_items`) - head, amount (paise), mandatory/optional, recurrence.
- **Installments** (`fee_structure_installments`) - when `payment_mode = installments`; server validates sum equals applicable item total.

**Versioning:** structure `version` increments when an update would affect rows with existing student assignments; assignments store `structure_version` and item snapshots.

**Copy:** `POST /fees/structures/copy` copies items and installment templates only (not assignments or payments).