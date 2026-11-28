# Implementation status -Examination & Assessment

## Completed

- Database migration `0018_examination_assessment.sql` and Drizzle schema `server/src/db/schema/examination.ts`
- School admin APIs under `/v1/school/examination/*`
- School admin UI with tabbed **Examinations** and **Report cards** pages (no extra sidebar items)
- Exam structure CRUD, subject configuration, structure copy (skip/replace/cancel modes)
- Examination instances, marks-entry window, controlled status transitions
- Marks assignments from teacher subject assignments; admin marks entry/review in School Admin
- Submission approval, correction return, admin mark correction with audit
- Publication preview guards and immutable publication snapshots
- Report card preview and class results from published snapshots
- Report card display settings (presentation toggles)
- Integration tests in `server/src/features/school/examination/examination.test.ts`

## Partial / limitations

- **Copy exam structure** UI currently copies to the same section (API supports multiple destinations; multi-destination Sheet not fully built)
- **Assessment components** stored and validated on structure; marks UI uses subject-level totals only (component-level entry UI deferred)
- **Exam schedule** per subject via API; minimal schedule editing in UI
- **Teacher marks entry** uses School Admin as stand-in until Teacher Portal auth exists
- **Server pagination** on examination list; some report views fetch up to 200 rows client-side

## Not implemented (per spec)

- Notifications
- Student/Parent Portal result screens
- Online examinations
- Rank computation when `showRank` is enabled