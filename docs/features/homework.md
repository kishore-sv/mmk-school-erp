# Homework management

Daily subject-wise homework for class sections. Teachers assign homework for authorised section and subject combinations; school admins manage any section; students and parents see published homework by date.

## Data model

- `section_homework` - one row per subject entry per section per calendar day (`homework_date` as PostgreSQL `DATE`, school-local).
- `homework_attachments` - optional files linked to `storage_uploads` with purpose `homework_attachment`.
- Status lifecycle: `draft` → `published` → `archived` (no hard delete).

## Permissions

| Role | Capabilities |
|------|----------------|
| School admin | CRUD, publish, archive any school section (`learning.homework`) |
| Teacher | Create/edit/publish own homework for assigned subject + section; view section homework |
| Student | Read published homework for active enrollment |
| Parent | Read published homework for selected linked child |

Teacher assignment validation uses `teacher_subject_assignments`, `teacher_section_assignments`, and `class_teacher_assignments` (no separate assignment system).

## APIs

School admin (`/v1/school`):

- `GET /homework` - list by academic year, class, section, date
- `GET /homework/section-subjects`
- `POST /homework`, `PATCH /homework/:id`, `POST /homework/:id/publish`, `POST /homework/:id/archive`
- Attachment intent/complete under `/homework/:id/attachments/*`

Portal/mobile (`/v1/school/portal` and `/v1/mobile/portal`):

- Student/parent: `GET /homework/daily`, attachment download
- Teacher: scopes, daily list, CRUD, publish, attachments

## Visibility

Students and parents only receive `published` homework for their placement. Draft and archived entries are hidden from portal daily views.

Publishing homework (admin create/publish or teacher publish) sends in-app and push notifications to active student portal accounts and linked parent accounts in that section (`HOMEWORK_PUBLISHED_STUDENT` / `HOMEWORK_PUBLISHED_GUARDIAN`). Notifications are idempotent per homework row (republishing an already published entry does not notify again).

## Attachments

PDF and images via existing presigned upload flow; downloads are authorised per school and section.

## Date handling

Homework dates are ISO calendar dates (`YYYY-MM-DD`) without UTC conversion for the school day boundary.