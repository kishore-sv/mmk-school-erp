# Timetable management - implementation status

## Delivered

- Migration `0011_timetable.sql`
- Backend: periods, bell schedule, rooms, entries, moves, suspend/restore, effective grid, holiday impact on calendar writes, audit events
- School Admin UI: weekly grid (desktop + mobile day layout), add/edit sheet, move sheet, suspend sheet, native drag-and-drop on desktop, periods and rooms managers
- Calendar: `timetableResolution: acknowledge` when holidays overlap existing classes
- Tests: `server/src/features/school/timetable/timetable.test.ts` (bell apply, holiday acknowledgement, occurrence move isolation, teacher conflict)
- Phase 2: scoped edit (`changeScope`), structured conflicts, transactional create/move revalidation, holiday impact/removal checks, card action menu + history sheet, `docs/timetable-management/scheduling-integrity.md`

## Setup order for admins

1. Activate an academic year  
2. **Periods** → apply bell schedule (or add periods manually)  
3. **Rooms** → create classrooms  
4. Academic data: classes, sections, subjects, teacher subject assignments  
5. **Timetable** → schedule classes  

## Known limitations

- Period **reorder** is API-supported; UI focuses on bell regenerate + manual add/archive/suspend.
- Move **scope** for recurring classes: occurrence, future (split entry), or entire series - chosen in move sheet after drag or “Move” action.
- Enabling **default Indian holidays** when classes exist on those dates requires the same acknowledgement flow as custom holidays.
- Cross-tenant isolation relies on existing school-admin auth; no separate permission roles yet beyond school admin.
- Concurrent edits: optimistic `revision` on entry PATCH/move/archive/restore; occurrence overrides bump entry revision; cross-request create races may still race (re-check inside transaction only).
- Calendar delete conflict UI must pass `confirmRestore=true` when API returns `HOLIDAY_REMOVE_CONFLICT`.