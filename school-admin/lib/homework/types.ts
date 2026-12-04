export type HomeworkItem = {
  id: string
  academicYearId: string
  gradeId: string
  sectionId: string
  subjectId: string
  subjectName: string
  subjectCode: string
  gradeName: string
  sectionName: string
  teacherId: string | null
  teacherName: string | null
  title: string
  description: string
  homeworkDate: string
  status: "draft" | "published" | "archived"
  createdByKind: "school_admin" | "staff"
  createdById: string
  updatedByKind: "school_admin" | "staff" | null
  updatedById: string | null
  publishedAt: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  attachments: Array<{ id: string; displayName: string; sortOrder: number }>
}

export type HomeworkSubjectOption = {
  id: string
  name: string
  code: string
}