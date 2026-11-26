# Student profile

Route: `/student-management/directory/[studentId]`.

`GET /v1/school/students/:id` returns full profile including sensitive caste fields for school admins only. Archive via `POST /students/:id/archive` (no hard delete).