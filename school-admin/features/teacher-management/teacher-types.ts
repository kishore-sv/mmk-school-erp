import type { PortalAccount } from "../student-management/student-types"

export type Department = {
  id: string
  name: string
  code: string
  description: string | null
  headStaffId: string | null
  status: string
  teacherCount: number
  createdAt: string
  updatedAt: string
}

export type TeacherListItem = {
  id: string
  employeeId: string
  staffNumber: string
  displayName: string
  designation: string
  departmentId: string | null
  departmentName: string | null
  employmentType: string
  employmentStatus: string
  workEmail: string
  status: string
  joiningDate: string
  photoUrl: string | null
  createdAt: string
  updatedAt: string
}

export type TeacherDetail = {
  id: string
  employeeId: string
  staffNumber: string
  firstName: string
  middleName: string | null
  lastName: string
  displayName: string
  dateOfBirth: string | null
  gender: string | null
  bloodGroup: string | null
  personalEmail: string | null
  personalPhone: string | null
  personalPhoneAlt: string | null
  departmentId: string | null
  departmentName: string | null
  departmentCode: string | null
  designation: string
  employmentType: string
  employmentStatus: string
  joiningDate: string
  reportingManagerId: string | null
  reportingManagerName: string | null
  workEmail: string
  workPhone: string | null
  qualification: string | null
  specialization: string | null
  yearsExperience: number | null
  address: {
    line1: string
    line2: string | null
    city: string
    state: string
    postalCode: string
    country: string
  }
  emergencyContact: {
    name: string | null
    relationship: string | null
    phone: string | null
  }
  internalNotes: string | null
  status: string
  photoUrl: string | null
  createdAt: string
  updatedAt: string
}

export type SubjectAssignment = {
  id: string
  academicYearId: string
  subjectId: string
  gradeId: string | null
  sectionId: string | null
  isPrimary: boolean
  status: string
  createdAt: string
}

export type SectionAssignment = {
  id: string
  academicYearId: string
  gradeId: string
  sectionId: string
  status: string
  createdAt: string
}

export type SubjectAssignmentInput = {
  academicYearId: string
  subjectId: string
  gradeId?: string
  sectionId?: string
  isPrimary?: boolean
}

export type SectionAssignmentInput = {
  academicYearId: string
  gradeId: string
  sectionId: string
}

export type ClassTeacherAssignment = {
  id: string
  academicYearId: string
  gradeId: string
  sectionId: string
  status: string
  createdAt: string
}

export type ClassTeacherAssignmentInput = {
  academicYearId: string
  gradeId: string
  sectionId: string
}

export type TeacherDraftPayload = Record<string, unknown>

export type { PortalAccount }

export const employmentTypeLabels: Record<string, string> = {
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
  temporary: "Temporary",
}

export const employmentStatusLabels: Record<string, string> = {
  active: "Active",
  on_leave: "On leave",
  inactive: "Inactive",
}