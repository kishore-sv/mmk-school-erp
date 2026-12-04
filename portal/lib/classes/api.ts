import { portalApi } from "@/lib/api"

export type PortalTeacherClassSubject = {
  id: string
  label: string
}

export type PortalTeacherClass = {
  gradeId: string
  sectionId: string
  label: string
  isClassTeacher: boolean
  studentCount: number
  subjects: PortalTeacherClassSubject[]
}

export type PortalTeacherClassesResponse = {
  academicYear: { id: string; name: string }
  classes: PortalTeacherClass[]
}

export async function fetchTeacherClasses() {
  return portalApi<PortalTeacherClassesResponse>("/classes")
}