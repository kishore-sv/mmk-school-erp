export type AcademicYear = { id: string; name: string; code: string; status: string }
export type Grade = { id: string; name: string; code: string; status: string; displayOrder: number }
export type Section = {
  id: string
  academicYearId: string
  gradeId: string
  name: string
  code: string
  status: string
}

export type StudentPlacement = {
  enrollmentId: string
  academicYearId: string
  gradeId: string
  sectionId: string
  rollNumber: string
  status: string
} | null

export type StudentListItem = {
  id: string
  studentNumber: string
  admissionNumber: string | null
  firstName: string
  middleName: string | null
  lastName: string
  displayName: string
  dateOfBirth: string
  gender: string | null
  bloodGroup: string | null
  status: string
  createdAt: string
  updatedAt: string
  placement: StudentPlacement
  gradeName: string
  sectionName: string
  academicYearName: string
  primaryGuardianName: string | null
  primaryGuardianPhone: string | null
  portalLoginUsername: string | null
  photoUrl: string | null
}

export type GuardianRow = {
  id: string
  relationshipType: "father" | "mother" | "guardian" | "grandparent" | "other"
  isPrimary: boolean
  isEmergencyContact: boolean
  status: string
  parentProfileId: string
  fullName: string
  phone: string
  phoneAlt: string | null
  email: string | null
  occupation: string | null
}

export type AcademicHistoryRow = {
  academicYearId: string
  academicYearName: string
  academicYearStatus: string
  gradeName: string | null
  sectionName: string | null
  rollNumber: string
  enrollmentStatus: string
  outcome: string | null
}

export type StudentDetail = {
  id: string
  studentNumber: string
  admissionNumber: string | null
  firstName: string
  middleName: string | null
  lastName: string
  displayName: string
  dateOfBirth: string
  gender: string | null
  bloodGroup: string | null
  status: string
  createdAt: string
  updatedAt: string
  placement: StudentPlacement
  nationality: string | null
  motherTongue: string | null
  previousSchool: string | null
  internalNotes: string | null
  address: {
    line1: string
    line2: string | null
    city: string
    state: string
    postalCode: string
    country: string
  }
  sensitive: {
    casteCategory: string | null
    casteSubcategory: string | null
    community: string | null
  } | null
  photoUrl: string | null
  gradeName: string | null
  sectionName: string | null
  academicYearName: string | null
}

export type PortalAccount = {
  id: string
  loginUsername: string
  status: string
  mustChangePassword: boolean
  lastLoginAt: string | null
  provisionedAt: string
}

export type GuardianInput = {
  fullName: string
  relationshipType: "father" | "mother" | "guardian" | "grandparent" | "other"
  phone: string
  phoneAlt: string
  email: string
  occupation: string
  isPrimary: boolean
  isEmergencyContact: boolean
  linkParentProfileId?: string
  relationshipId?: string
}

export type DraftPayload = Record<string, unknown>

export { sectionSelectLabel } from "@/lib/section-select-label"