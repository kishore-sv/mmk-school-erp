# Examination & Assessment Management

School admin exposes **two** sidebar pages only:

| Route | Tabs |
| --- | --- |
| `/examination-assessment/examinations` | Exam structures · Examinations · Marks entry & review · Published results (`?tab=structures\|examinations\|marks\|published`) |
| `/examination-assessment/report-cards` | Student report cards · Class results · Report card settings (`?tab=student\|class\|settings`) |

## Concepts

- **Exam structure entry** -reusable pattern slot per academic year, class, and section (for example FA-1, Mid-Term).
- **Examination instance** -a scheduled conduct of one structure entry for that year/class/section.
- **Marks assignment/submission** -per subject evaluator workflow with revisions and admin review.
- **Publication** -immutable snapshot with grading bands frozen at publish time.

Grading rules come from **Academic Management → Grading** (pass percentage and bands). No second grading system is introduced.

## Teacher portal boundary

Teachers enter marks through the portal at `/teacher/marks` (and the same APIs on mobile). Portal routes under `/v1/school/portal/marks/*` reuse the examination marks workflow: list assignments where the signed-in teacher is the evaluator, save draft, and submit for admin review.

School admin continues to use `/v1/school/examination/marks-submissions/*` for review, approve, return, and admin correction.

## Student & parent portal

Signed-in students and parents read **published** results for the **active academic year** only via:

- `GET /v1/school/portal/exams/results` - list examinations with summary marks for the enrolled student (parent uses the selected child).
- `GET /v1/school/portal/exams/report-card?examinationId=` - subject-wise report card for one published examination.

Unpublished or prior-year examinations are not returned.

## Notifications

Publication records `publishedAt`, actor, and versioned `results_snapshot`. No email/SMS/push code is added; a future notification service can subscribe to `examination.results_published` audit events.

## Deferred

- PDF/print report card rendering (preview is on-screen only unless existing print styles are used)
- Rank calculation (settings flag exists; ranking logic not enabled)