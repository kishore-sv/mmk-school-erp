# Fee management database and API

## Schema

Source of truth: `server/src/db/schema/fees.ts`, migration `0019_fee_management.sql`.

## API prefix

`/v1/school/fees/*` (school admin session + CSRF on writes).

| Area | Methods |
| --- | --- |
| Heads | `GET/POST /heads`, `GET/PATCH /heads/:id` |
| Structures | `GET/POST /structures`, `GET/PATCH /structures/:id`, `POST /structures/copy` |
| Assignments | `GET/POST /assignments`, `POST /assignments/preview`, `GET /assignments/:id`, `POST /assignments/:id/concessions` |
| Collections | `GET /collections/dues`, `GET /collections/payments`, `POST /collections/offline` |
| Summary | `GET /summary` |
| Receipts | `GET /receipts/:id` |
| Providers | `GET /payment-providers`, `POST /payment-providers/paytm`, `PATCH /payment-providers/:provider`, `POST /payment-providers/:provider/verify` |
| Online | `POST /payments/online` |
| Webhook | `POST /fees/webhooks/paytm/callback` (no CSRF) |

All list endpoints support pagination query params where defined in `fee.schemas.ts`.