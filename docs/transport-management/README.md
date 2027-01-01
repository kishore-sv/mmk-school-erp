# Transport management

School Admin module for registering vehicles and configuring bus routes with independent morning pickup and afternoon drop schedules.

## Scope (current)

- Vehicle registry (bus, mini bus, van, other)
- Routes with optional vehicle assignment and optional driver name/mobile on the route
- Morning pickup and/or afternoon drop schedules per route
- Ordered stops with arrival times (12-hour input, stored as 24-hour `HH:MM`)
- Active / inactive / archived (archive) lifecycle
- Permissions: `transport.routes`, `transport.vehicles`
- Grade-wise student transport assignments (per academic year)
- **Bus / vehicle tracking** (driver app, GPS trips, parent/student/admin tracking UIs) when `transport_vehicle_tracking` is enabled
- Transport fees remain **out of scope**

## Data model

| Table | Purpose |
| --- | --- |
| `transport_vehicles` | Physical fleet per school |
| `transport_routes` | Route header, driver fields, optional `vehicle_id` |
| `transport_route_schedules` | `morning_pickup` or `afternoon_drop` per route |
| `transport_route_stops` | Ordered stops with `arrival_time` and `sequence` |
| `student_transport_assignments` | Per-student route/vehicle/stop assignment for an academic year |

Unique constraints: `(school_id, registration_number)`, `(school_id, route_code)`, `(route_id, schedule_type)`, `(schedule_id, sequence)`.

## API (school host, `/v1/school`)

### Vehicles

- `GET /transport/vehicles` - list (`page`, `pageSize`, `q`, `vehicleType`, `status`, `assignment`)
- `GET /transport/vehicles/:id`
- `POST /transport/vehicles`
- `PATCH /transport/vehicles/:id`
- `POST /transport/vehicles/:id/archive`

### Routes

- `GET /transport/routes/suggest-code?routeName=`
- `GET /transport/routes` - list (`page`, `pageSize`, `q`, `status`, `vehicleId`, `scheduleType`)
- `GET /transport/routes/:id`
- `POST /transport/routes` - transactional create (route + schedules + stops)
- `PATCH /transport/routes/:id` - replaces schedules when `schedules` is sent
- `POST /transport/routes/:id/archive`

## Validation

- Stop arrival times must increase with sequence (optional `allowEqualStopTimes` on create/update)
- Duplicate schedule types on one route are rejected
- Only **active** vehicles may be assigned
- Active routes sharing a vehicle cannot have overlapping schedule time windows (first to last stop)
- Inactive vehicles cannot be archived while assigned to an active route

## UI

- `/transport-management/vehicles`
- `/transport-management/routes`
- `/transport-management/grade-wise-bus-students`

## Student assignments (school admin)

- `GET /transport/student-assignments` — paginated students with assignment status
- `GET /transport/student-assignments/summary` — totals for summary cards
- `GET /transport/student-assignments/route-options?routeId=` — vehicles and stops for a route
- `POST /transport/student-assignments/check-conflicts`
- `POST /transport/student-assignments` — bulk assign (`skip_assigned` | `replace_existing`)
- `PATCH /transport/student-assignments/:id`
- `POST /transport/student-assignments/:id/remove`
- `POST /transport/student-assignments/bulk-remove`

One **active** assignment per student per academic year. Removal sets `status = removed` (history retained).

## Migration

- `0023_transport_management.sql`
- `0051_student_transport_assignments.sql`
- `0057_transport_tracking.sql` (drivers, trips, GPS, stop coordinates)

## Tracking (when enabled)

- Driver mobile API: `/v1/mobile/driver/*`
- School admin: `/transport/tracking/trips`
- Portal / mobile portal: `/transport/tracking`
- Stop coordinates required on routes before drivers can start trips

## Portal and mobile (read-only)

**Teachers** can still browse all **active** school routes (read-only). **Students and parents** see only their own active assignment for the current academic year; the full route catalogue is not exposed to them.

| Client | Route |
| --- | --- |
| Web portal (teacher) | `/{role}/transport/routes` — full route list |
| Web portal (student/parent) | same URL — assigned transport only |
| Web API (teacher) | `GET /v1/school/portal/transport/routes`, `.../routes/:routeId` |
| Web API (student/parent) | `GET /v1/school/portal/transport/assignment` |
| Mobile API | same split; assignment at `.../transport/assignment` |

Driver mobile is shown on the assignment/detail view when configured.