# Scheduling integrity (Phase 2)

## Recurring vs one-time changes

- **Weekly entries** live in `timetable_entries` with `day_of_week` and optional `effective_from` / `effective_until`.
- **One-off classes** use the same table with `effective_from = effective_until`.
- **Occurrence-only** moves and edits use `timetable_overrides` (relocate / suspend) or a new date-specific entry; the recurring row is not rewritten.
- **Future** changes split the series: close the old row before the effective date and insert a successor from that date.
- **Entire series** updates the recurring row (with revision check) and supersedes active overrides where applicable.

UI/API `changeScope` / `scope` values: `occurrence`, `future`, `series`.

## Effective timetable precedence

For each date and period, `placementsOnDate` composes:

1. Active recurring entries matching working days and effective range  
2. Overrides: relocate (hide origin, show destination), suspend (show as suspended)  
3. Academic Calendar holidays (full-width row; classes may remain in data but day is marked holiday)  
4. Period closures and inactive / break periods  

Relocated occurrences appear only at the destination. Suspended occurrences stay visible with Suspended status. Holidays take visual precedence on the grid.

## Conflict detection

All create, update, move, and restore paths call `findConflicts` / `weeklySeriesConflicts` on the server. Checks use **period start/end times**, not period ids alone. Types: section, teacher, room, holiday, period, working_day.

Conflict responses use code `TIMETABLE_CONFLICT` with structured `details` (type, date, entryId, time range).

Create/move occurrence commits re-validate conflicts inside a database transaction; entry updates use conditional `revision` updates.

## Holidays

- Calendar remains the source of truth. `GET /timetable/holiday-impact?from=&to=` previews classes affected when adding holidays.
- Creating/updating holidays may require `timetableResolution: acknowledge` when classes exist.
- Deleting a holiday runs `holidayRemovalImpact`; if restoring classes would clash, delete requires `?confirmRestore=true`.

## Mobile / accessibility

Each card has an actions menu (view, edit, move, suspend/restore, history). Move uses a bottom sheet with scope selection for weekly classes and a confirmation summary. Drag-and-drop remains on desktop.

## Audit

`GET /timetable/entries/:id/history` returns school admin audit rows for the entry. Occurrence edits log `school.timetable_entry_occurrence_updated`.

## Tests

See `server/src/features/school/timetable/timetable.test.ts`: bell apply, holiday acknowledgement, occurrence move isolation, teacher double-booking rejection.

## Partial / future

- Serializable locking across concurrent creates for the same slot (today: transactional re-check + revision on entry rows).
- Dedicated occurrence field-patch table (today: suspend + one-off entry for occurrence edits).
- Calendar UI wired to `GET /timetable/holiday-impact` preview (API available).