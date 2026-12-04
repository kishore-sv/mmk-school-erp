export type HomeworkAttachment = {
  id: string
  displayName: string
  sortOrder: number
}

export type HomeworkItem = {
  id: string
  subjectName: string
  subjectCode: string
  teacherName: string | null
  title: string
  description: string
  homeworkDate: string
  status?: "draft" | "published" | "archived"
  attachments: HomeworkAttachment[]
}

export type HomeworkDailyResponse = {
  date: string
  items: HomeworkItem[]
  context?: {
    studentId: string
    displayName: string
    classLabel: string | null
    sectionLabel: string | null
  }
}

export type TeacherHomeworkScopes = {
  sections: Array<{ gradeId: string; sectionId: string; label: string }>
  subjectsBySection: Record<string, Array<{ id: string; label: string }>>
}