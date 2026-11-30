# Transport management

School Admin module for registering vehicles and configuring bus routes with independent morning pickup and afternoon drop schedules.

## Scope (current)

- Vehicle registry (bus, mini bus, van, other)
- Routes with optional vehicle assignment and optional driver name/mobile on the route
- Morning pickup and/or afternoon drop schedules per route
- Ordered stops with arrival times (12-hour input, stored as 24-hour `HH:MM`)
- Active / inactive / archived (archive) lifecycle
- Permissions: `transport.routes`, `transport.vehicles`
- Student allocation, GPS, driver apps, and fees are **out of scope**

## Data model

| Table | Purpose |
| --- | --- |
| `transport_vehicles` | Physical fleet per school |
| `transport_routes` | Route header, driver fields, optional `vehicle_id` |
| `transport_route_schedules` | `morning_pickup` or `afternoon_drop` per route |
| `transport_route_stops` | Ordered stops with `arrival_time` and `sequence` |

Unique constraints: `(school_id, registration_number)`, `(school_id, route_code)`, `(route_id, schedule_type)`, `(schedule_id, sequence)`.

## API (school host, `/v1/school`)

### Vehicles

- `GET /transport/vehicles` — list (`page`, `pageSize`, `q`, `vehicleType`, `status`, `assignment`)
- `GET /transport/vehicles/:id`
- `POST /transport/vehicles`
- `PATCH /transport/vehicles/:id`
- `POST /transport/vehicles/:id/archive`

### Routes

- `GET /transport/routes/suggest-code?routeName=`
- `GET /transport/routes` — list (`page`, `pageSize`, `q`, `status`, `vehicleId`, `scheduleType`)
- `GET /transport/routes/:id`
- `POST /transport/routes` — transactional create (route + schedules + stops)
- `PATCH /transport/routes/:id` — replaces schedules when `schedules` is sent
- `POST /transport/routes/:id/archive`

## Validation

- Stop arrival times must increase with sequence (optional `allowEqualStopTimes` on create/update)
- Duplicate schedule types on one route are rejected
- Only **active** vehicles may be assigned
- Active routes sharing a vehicle cannot have overlapping schedule time windows (first to last stop)
- Inactive vehicles cannot be archived while assigned to an active route

## UI

- `/transport-management/routes`
- `/transport-management/vehicles`

## Migration

`0023_transport_management.sql`

## Portal and mobile (read-only)

Teacher, student, and parent users can view **active** routes only. School Admin APIs under `/transport/*` remain write-capable and are not exposed to portal sessions.

| Client | Route |
| --- | --- |
| Web portal (all roles) | `/{role}/transport/routes` |
| Web API | `GET /v1/school/portal/transport/routes`, `GET /v1/school/portal/transport/routes/:routeId` |
| Mobile API | `GET /v1/mobile/portal/transport/routes`, `GET /v1/mobile/portal/transport/routes/:routeId` |
| Mobile app | Settings → Transport routes; detail modal with call driver (`tel:`) when mobile is configured |

Portal list search matches route name, code, driver, and vehicle registration. Inactive vehicles on a route are shown as unassigned. Driver mobile is shown only on the detail view. Student/parent route assignment is **not** part of this release.