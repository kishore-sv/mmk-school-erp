export type TeacherClassSubject = {
  id: string
  label: string
}

export type TeacherClassItem = {
  gradeId: string
  sectionId: string
  label: string
  isClassTeacher: boolean
  studentCount: number
  subjects: TeacherClassSubject[]
}

export type TeacherClassesResponse = {
  academicYear: { id: string; name: string }
  classes: TeacherClassItem[]
}