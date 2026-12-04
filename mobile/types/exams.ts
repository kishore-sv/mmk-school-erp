export type PortalExamResultSummary = {
  examinationId: string
  examinationName: string
  publishedAt: string
  percentage: number
  grade: string | null
  resultStatus: string
}

export type PortalExamResultsList = {
  academicYearName: string
  contextLabel: string | null
  student: {
    displayName: string
    rollNumber: string | null
    classLabel: string | null
    sectionLabel: string | null
  }
  items: PortalExamResultSummary[]
}

export type PortalExamReportCardSubject = {
  subjectName: string
  maxMarks: number
  obtained: number
  percentage: number
  grade: string | null
  status: string
}

export type PortalExamReportCard = {
  academicYearName: string
  gradeName: string
  sectionName: string
  examinationName: string
  publishedAt: string
  student: {
    studentName: string
    rollNumber: string
    percentage: number
    grade: string | null
    resultStatus: string
    totalMax: number
    totalObtained: number
    subjects: PortalExamReportCardSubject[]
  }
}