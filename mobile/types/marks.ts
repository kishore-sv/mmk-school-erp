export type TeacherMarksQueueItem = {
  submissionId: string
  examinationId: string
  examinationName: string
  academicYearName: string
  gradeName: string
  sectionName: string
  subjectName: string
  eligibleStudents: number
  enteredStudents: number
  submissionStatus: string
  examinationStatus: string
  marksEntryOpensAt: string | null
  marksEntryClosesAt: string | null
  editable: boolean
}

export type TeacherMarksQueue = {
  academicYearName: string
  items: TeacherMarksQueueItem[]
}

export type MarksResultStatus = "present" | "absent" | "exempt"

export type TeacherMarksStudentLine = {
  enrollmentId: string
  studentName: string
  rollNumber: string
  status: MarksResultStatus | string
  marksObtained: number | null
}

export type TeacherMarksSubmission = {
  submissionId: string
  status: string
  subjectName: string
  maxMarks: number
  examinationId: string
  examinationName: string
  classLabel: string | null
  examinationStatus: string
  marksEntryOpensAt: string | null
  marksEntryClosesAt: string | null
  returnReason: string | null
  editable: boolean
  students: TeacherMarksStudentLine[]
}

export type MarksDraftSaveBody = {
  results: {
    studentEnrollmentId: string
    status: MarksResultStatus
    marksObtained: number | null
  }[]
}