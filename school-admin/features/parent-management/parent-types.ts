import type { PortalAccount } from "../student-management/student-types"

export type RelationshipType = "father" | "mother" | "guardian" | "grandparent" | "other"

export type ParentListItem = {
  id: string
  parentNumber: string
  fullName: string
  phone: string
  email: string | null
  status: string
  portalLoginUsername: string | null
  linkedStudentCount: number
  linkedStudentsPreview: Array<{
    studentId: string
    studentName: string
    studentNumber: string
  }>
  photoUrl: string | null
  createdAt: string
  updatedAt: string
}

export type ParentDetail = {
  id: string
  parentNumber: string
  firstName: string | null
  middleName: string | null
  lastName: string | null
  fullName: string
  dateOfBirth: string | null
  gender: string | null
  phone: string
  phoneAlt: string | null
  email: string | null
  occupation: string | null
  address: {
    line1: string | null
    line2: string | null
    city: string | null
    state: string | null
    postalCode: string | null
    country: string | null
  }
  status: string
  photoUrl: string | null
  createdAt: string
  updatedAt: string
}

export type LinkedStudentRow = {
  relationshipId: string
  relationshipType: RelationshipType
  isPrimary: boolean
  isEmergencyContact: boolean
  status: string
  student: {
    id: string
    studentNumber: string
    displayName: string
    status: string
  }
  placement: {
    enrollmentId: string
    academicYearId: string
    academicYearName: string | null
    gradeId: string
    gradeName: string | null
    sectionId: string
    sectionName: string | null
    rollNumber: string
  } | null
}

export type StudentSearchHit = {
  id: string
  studentNumber: string
  displayName: string
  rollNumber: string
  gradeName: string
  sectionName: string
  academicYearId: string
}

export type LinkedStudentInput = {
  studentId: string
  relationshipType: RelationshipType
  isPrimary?: boolean
  isEmergencyContact?: boolean
  relationshipId?: string
}

export type ParentDraftPayload = Record<string, unknown>

export type { PortalAccount }

export const relationshipLabels: Record<RelationshipType, string> = {
  father: "Father",
  mother: "Mother",
  guardian: "Legal guardian",
  grandparent: "Grandparent",
  other: "Other",
}