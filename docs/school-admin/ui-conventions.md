# School Admin UI conventions

## Section dropdown labels

When a control lets the user choose a **section** (not only a grade/class), option text must use **`{grade}-{section}`** so the same section name in different grades stays unambiguous (e.g. `1-A`, `2-A`, `10-B`).

- **Implementation:** `sectionSelectLabel()` and `sectionSelectOptions()` in `school-admin/lib/section-select-label.ts`.
- **Do not** use section `name` or `code` alone in `<select>` options when the list can include more than one grade.
- **Grade filter:** If the UI also filters by class, still use the full `{grade}-{section}` label in the section list (matches Student directory).
- **Empty / all:** Placeholder options such as “Choose a section” or “All sections” are unchanged; only real section rows use the combined label.

Student directory, Add Student, Add Teacher, and Timetable Management already follow this pattern. New screens should import from the shared helper instead of duplicating label logic.