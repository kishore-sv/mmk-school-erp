import { api } from "@/lib/api"

export type AnalyticsQuery = {
  academicYearId: string
  gradeId?: string
  sectionId?: string
  fromDate?: string
  toDate?: string
}

export type AnalyticsOverviewResponse = {
  generatedAt: string
  fromDate: string
  toDate: string
  definitions: Record<string, string>
  kpis: {
    enrolledStudents: number
    newlyAdmittedStudents: number
    newlyAdmittedComparison: { previous: number; changePercent: number | null } | null
    archivedOrWithdrawnStudents: number
    activeTeachers: number
    newTeachers: number
    activeSections: number
    upcomingExaminations: number | null
    todayAttendance: {
      percentage: number | null
      present: number
      absent: number
      marked: number
    } | null
  }
}

export type AnalyticsStudentsResponse = {
  generatedAt: string
  enrollmentTrend: Array<{ month: string; label: string; newEnrollments: number }>
  studentsByGrade: Array<{ gradeId: string; gradeName: string; count: number }>
  studentsBySection: Array<{ sectionId: string; sectionName: string; gradeName: string; count: number }>
  enrollmentStatusDistribution: Array<{ status: string; count: number }>
  studentRecordStatusDistribution: Array<{ status: string; count: number }>
}

export type AnalyticsAttendanceResponse = {
  generatedAt: string
  dailyTrend: Array<{ date: string; percentage: number | null; marked: number }>
  distribution: Array<{ status: string; count: number; label: string }>
  gradeWise: Array<{ gradeId: string; gradeName: string; percentage: number | null; marked: number }>
  summary: {
    averageAttendancePercentage: number | null
    highestGrade: { gradeName: string; percentage: number | null } | null
    lowestGrade: { gradeName: string; percentage: number | null } | null
    totalMarkedRecords: number
  }
}

export type AnalyticsTeacherAttendanceBlock = {
  dailyTrend: Array<{ date: string; percentage: number | null; marked: number }>
  distribution: Array<{ status: string; count: number; label: string }>
  summary: {
    averageAttendancePercentage: number | null
    totalMarkedRecords: number
  }
}

export type AnalyticsTeachersResponse = {
  generatedAt: string
  byDepartment: Array<{ departmentId: string | null; departmentName: string; count: number }>
  teachersWithClassAssignments: number
  joiningTrend: Array<{ month: string; newTeachers: number }>
  teacherAttendance: AnalyticsTeacherAttendanceBlock | null
  teacherAttendanceAccessible: boolean
}

export type AnalyticsAdmissionsResponse = {
  generatedAt: string
  available: boolean
  reason?: string
  summary?: Record<string, number>
  statusDistribution?: Array<{ status: string; count: number; percentage: number }>
  applicationTrends?: Array<{ period: string; count: number }>
  enrollmentAnalytics?: {
    conversionRate: number
    enrolledStudents: number
    acceptedApplications: number
    pendingEnrollment: number
  }
}

export type AnalyticsExaminationsResponse = {
  generatedAt: string
  statusCounts: Array<{ status: string; count: number }>
  publishedReportCards: number
  upcomingExaminations: number
  studentsWithPublishedResults: number
  overallPassPercentage: number | null
  gradeWisePerformance: Array<{
    gradeId: string
    gradeName: string
    averagePercentage: number | null
    passPercentage: number | null
    studentsWithResults: number
  }>
  subjectWiseAverage: Array<{ subjectName: string; averagePercentage: number | null }>
}

function toSearchParams(query: AnalyticsQuery): string {
  const params = new URLSearchParams()
  params.set("academicYearId", query.academicYearId)
  if (query.gradeId) params.set("gradeId", query.gradeId)
  if (query.sectionId) params.set("sectionId", query.sectionId)
  if (query.fromDate) params.set("fromDate", query.fromDate)
  if (query.toDate) params.set("toDate", query.toDate)
  return params.toString()
}

export async function getAnalyticsOverview(query: AnalyticsQuery) {
  return api<AnalyticsOverviewResponse>(`/analytics/overview?${toSearchParams(query)}`)
}

export async function getAnalyticsStudents(query: AnalyticsQuery) {
  return api<AnalyticsStudentsResponse>(`/analytics/students?${toSearchParams(query)}`)
}

export async function getAnalyticsAttendance(query: AnalyticsQuery) {
  return api<AnalyticsAttendanceResponse>(`/analytics/attendance?${toSearchParams(query)}`)
}

export async function getAnalyticsTeachers(query: AnalyticsQuery) {
  return api<AnalyticsTeachersResponse>(`/analytics/teachers?${toSearchParams(query)}`)
}

export async function getAnalyticsAdmissions(query: AnalyticsQuery) {
  return api<AnalyticsAdmissionsResponse>(`/analytics/admissions?${toSearchParams(query)}`)
}

export async function getAnalyticsExaminations(query: AnalyticsQuery) {
  return api<AnalyticsExaminationsResponse>(`/analytics/examinations?${toSearchParams(query)}`)
}