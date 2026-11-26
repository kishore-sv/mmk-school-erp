# Student directory

Route: `/student-management/directory`.

Server-backed list at `GET /v1/school/students` with `q`, `academicYearId`, `gradeId`, `sectionId`, `status`, `page`, `pageSize`, `sort`.

Table and grid share filters and pagination. Caste and internal notes never appear in directory responses.

View mode is stored in `localStorage` (`student-directory-view`).