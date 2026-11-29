# Student fee assignments

Bridge from structure to obligation (`student_fee_assignments`).

One **active** assignment per enrollment (partial unique index).

Snapshot fields: structure name/version, items (`student_fee_assignment_items`), installment obligations, totals, concessions, payable.

Assignment does not run automatically on student create/promotion; admin runs preview → confirm from **Structures → Student fee assignments**.

Promotion preserves prior-year assignments; new year requires a new assignment.