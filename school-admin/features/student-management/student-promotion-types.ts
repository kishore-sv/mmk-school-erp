import type { AcademicYear, Grade, Section } from "./student-types"

export type PromotionBatch = {
  id: string
  sourceAcademicYearId: string
  destinationAcademicYearId: string
  status: string
  sourceYearName: string | null
  destinationYearName: string | null
  totalStudents: number
  countPromoted: number
  countRetained: number
  countCompleted: number
  countLeaving: number
  countPending: number
  executedAt: string | null
  executedByName: string | null
}

export type PromotionOverview = {
  totalStudents: number
  suggestedForPromotion: number
  retained: number
  pendingDecision: number
  completedPromotion: number
  readyToExecute: number
}

export type PromotionStudentRow = {
  id: string
  studentNumber: string
  displayName: string
  photoUrl: string | null
  sourceGradeId: string
  sourceGradeName: string | null
  sourceSectionId: string
  sourceSectionName: string | null
  sourceRollNumber: string
  resultStatus: string | null
  decision: string
  destinationGradeId: string | null
  destinationGradeName: string | null
  destinationSectionId: string | null
  destinationSectionName: string | null
  destinationRollNumber: string | null
  reason: string | null
  itemStatus: string
  validationErrors: string[]
}

export type PromotionPreview = {
  summary: {
    promoted: number
    retained: number
    completed: number
    leaving: number
    pending: number
    errors: number
    skipped: number
  }
  canExecute: boolean
  students: Array<{
    studentId: string
    displayName: string
    previousClassSection: string
    newClassSection: string
    newRollNumber: string | null
    decision: string
    validationErrors: string[]
  }>
  errors: Array<{ studentId: string; displayName: string; errors: string[] }>
}

export type SectionStat = {
  sectionId: string
  name: string
  code: string
  capacity: number
  currentOccupancy: number
  incomingFromBatch: number
  remaining: number
}

export type PromotionContext = {
  years: AcademicYear[]
  grades: Grade[]
  destSections: Section[]
}