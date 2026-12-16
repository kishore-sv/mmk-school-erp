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
    subjects: Array<{
      subjectName: string
      maxMarks: number
      obtained: number
      percentage: number
      grade: string | null
      status: string
    }>
  }
}

export type PortalExamTimetableList = {
  academicYearName: string
  contextLabel: string | null
  items: Array<{
    examinationId: string
    examinationName: string
    publishedAt: string
    versionNumber: number
  }>
}

export type PortalExamTimetableDetail = {
  examinationId: string
  versionNumber: number
  publishedAt: string
  generalInstructions: string | null
  rows: Array<{
    subjectName: string
    examDate: string | null
    examStartTime: string | null
    examEndTime: string | null
    durationLabel: string | null
    roomName: string | null
    scheduleInstructions: string | null
  }>
}

export type PortalExamHallTicketList = {
  academicYearName: string
  contextLabel: string | null
  items: Array<{
    examinationId: string
    examinationName: string
    publishedAt: string
  }>
}