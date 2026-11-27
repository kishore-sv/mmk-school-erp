# Timetable management (school admin)

Weekly schedules are stored once per school (`timetable_entries`) and rendered as **section** or **teacher** views. Holidays come only from **School Setup → Academic calendar** (custom entries and optional Indian defaults).

## Routes

| Route | Purpose |
| --- | --- |
| `/timetable-management` | Main grid: section / teacher toggle, week navigation, cards |
| `/timetable-management/section` | Same UI, section view selected |
| `/timetable-management/teacher` | Same UI, teacher view selected |
| `/timetable-management/periods` | Bell schedule and period list |
| `/timetable-management/rooms` | Classroom catalogue |

## Data model (summary)

- **Periods** (`timetable_periods`) - per academic year; teaching, short break, lunch; active / suspended / archived.
- **Rooms** (`school_rooms`) - school-wide classrooms.
- **Entries** (`timetable_entries`) - weekly pattern (`day_of_week`) or one-off (`effective_from` = `effective_until`).
- **Overrides** (`timetable_overrides`) - per-date suspend or relocate without rewriting the whole pattern.
- **Bell settings** (`timetable_bell_settings`, `timetable_bell_breaks`) - generator input for periods.

Timezone for display and date boundaries: **Asia/Kolkata** (date-only ISO strings in APIs).

## Effective timetable

`GET /v1/school/timetable/effective` merges:

1. Active entries in range  
2. Overrides (suspend / relocate)  
3. Calendar holidays (full-width row, no period cells)  
4. Working days from school setup  
5. Period configuration (breaks shown, not schedulable)

## API prefix

All routes under `/v1/school/timetable/*` (see `server/src/features/school/school.routes.ts`).

## Out of scope (this milestone)

- Student attendance / present-absent on cards  
- Timetable import wizard  
- Auto-generated timetables  
- Teacher/parent portal timetables