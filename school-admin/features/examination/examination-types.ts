export type AcademicYear = { id: string; name: string; status: string }
export type Grade = { id: string; name: string; code: string }
export type Section = {
  id: string
  academicYearId: string
  gradeId: string
  name: string
  code: string
  status: string
}
export type Subject = { id: string; name: string; code: string; status: string }