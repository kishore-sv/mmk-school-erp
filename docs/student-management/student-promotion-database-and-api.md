# Student promotion — database and API

## Migration

`0012_student_promotion.sql`

| Table / column | Purpose |
| --- | --- |
| `student_enrollments.year_end_outcome` | Source-year closure outcome |
| `student_promotion_batches` | Batch metadata, counts, idempotency key, execution audit fields |
| `student_promotion_items` | Per-student draft decisions and validation |

One **preparing** batch per school per source/destination year pair.

## APIs (`/v1/school`)

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/student-promotions/batches` | Open/resume batch; seeds items |
| GET | `/student-promotions/batches/history` | Completed/failed batches |
| GET | `/student-promotions/batches/:id` | Batch + student decisions |
| GET | `/student-promotions/batches/:id/overview` | Summary cards |
| GET | `/student-promotions/batches/:id/students` | Paginated, filterable list |
| PATCH | `/student-promotions/batches/:id/students/:studentId` | Individual edit |
| PATCH | `/student-promotions/batches/:id/students/bulk` | Bulk patch |
| POST | `/student-promotions/batches/:id/prepare-section` | Prepare all students in a source section for the next class |
| POST | `/student-promotions/batches/:id/suggest-sections` | Auto section allocation |
| POST | `/student-promotions/batches/:id/suggest-roll-numbers` | Auto roll suggestion |
| GET | `/student-promotions/batches/:id/preview` | Pre-execution validation; optional `sourceGradeId` + `sourceSectionId` for section scope |
| GET | `/student-promotions/batches/:id/section-stats` | Capacity helper |
| POST | `/student-promotions/batches/:id/execute` | Requires `Idempotency-Key`; optional JSON `{ section: { sourceGradeId, sourceSectionId } }` for section-only execution |

Tenant scope is enforced on every query. Audit actions: `student_promotion.batch_created`, `section_prepared`, `section_executed`, `item_updated`, `bulk_updated`, `executed`, `execution_failed`.

## Permissions

Uses existing school-admin session + CSRF on mutations (same as other student writes).

## Future integration

Examination results may populate a read-only **result** column when the exams module exists; promotion remains admin-driven.