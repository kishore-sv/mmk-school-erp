# School setup - shifts, working days, calendar

School Admin routes under `/school-setup/*`. Data is tenant-scoped to the signed-in school.

## Shifts (`/school-setup/shifts`)

- API: `GET/POST /v1/school/shifts`, `PATCH/DELETE /v1/school/shifts/{id}`
- Fields: name, code, start/end time (**12-hour with AM/PM**, e.g. `8:00 AM`), optional description, status
- End time must be after start time; shift codes are unique per school

## Working days (`/school-setup/working-days`)

- API: `GET/PATCH /v1/school/working-days`
- Seven rows per school (`dayOfWeek` 0 = Sunday … 6 = Saturday)
- Default on first load: Monday–Friday working, Saturday–Sunday non-working
- Holidays and exceptions belong on the school calendar, not here

## Calendar (`/school-setup/calendar`)

Admin-only configuration today. **Portal and mobile** will read the same APIs later (not wired in those apps yet).

### Settings

- `GET/PATCH /v1/school/calendar/settings`
- `useDefaultIndianHolidays` (default **true**): when enabled, gazetted Indian national holidays are merged into the month view. When disabled, only custom holidays and events appear.

### Default Indian holidays

- Defined in `server/src/features/school/calendar/indian-national-holidays.ts` (fixed dates + gazetted variable dates for 2025–2031).
- Admins can **edit** (title, date, description) or **hide** a default holiday via `POST /v1/school/calendar/default-overrides`.

### Custom entries

- `GET /v1/school/calendar/month?year=&month=` - merged month grid data
- `POST/PATCH/DELETE /v1/school/calendar/entries` - school holidays and special events (`kind`: `holiday` | `event`)
- Optional start/end times when `allDay` is false

### UI reference

Month grid with pink holiday chips and blue event chips, detail dialog, and toggle for default national holidays (aligned with portal calendar mockups; portal rendering is a later milestone).