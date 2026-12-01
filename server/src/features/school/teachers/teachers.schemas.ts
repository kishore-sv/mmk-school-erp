import { z } from "zod"

const phone = z
  .string()
  .trim()
  .min(10)
  .max(15)
  .regex(/^[0-9+\-\s()]+$/, "Enter a valid phone number.")

const optionalPhone = z
  .string()
  .trim()
  .max(15)
  .regex(/^[0-9+\-\s()]+$/, "Enter a valid phone number.")
  .optional()
  .or(z.literal(""))

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")

const subjectAssignmentInput = z.object({
  academicYearId: z.string().uuid(),
  subjectId: z.string().uuid(),
  gradeId: z.string().uuid().optional(),
  sectionId: z.string().uuid().optional(),
  isPrimary: z.boolean().optional(),
})

const sectionAssignmentInput = z.object({
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid(),
})

const classTeacherAssignmentInput = z.object({
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid(),
})

const teacherCoreFields = {
  employeeId: z.string().trim().min(1).max(64).optional(),
  firstName: z.string().trim().min(1).max(80),
  middleName: z.string().trim().max(80).optional(),
  lastName: z.string().trim().min(1).max(80),
  dateOfBirth: isoDate.optional(),
  gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).optional(),
  bloodGroup: z.string().trim().max(8).optional(),
  photoUploadId: z.string().uuid().optional(),
  personalEmail: z.string().trim().email().optional().or(z.literal("")),
  personalPhone: optionalPhone,
  personalPhoneAlt: optionalPhone,
  departmentId: z.string().uuid().nullable().optional(),
  designation: z.string().trim().min(1).max(120),
  employmentType: z.enum(["full_time", "part_time", "contract", "temporary"]).optional(),
  employmentStatus: z.enum(["active", "on_leave", "inactive"]).optional(),
  joiningDate: isoDate,
  reportingManagerId: z.string().uuid().nullable().optional(),
  workEmail: z.string().trim().email(),
  workPhone: optionalPhone,
  qualification: z.string().trim().max(200).optional(),
  specialization: z.string().trim().max(200).optional(),
  yearsExperience: z.number().int().min(0).max(80).optional(),
  addressLine1: z.string().trim().min(1).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(120),
  state: z.string().trim().min(1).max(120),
  postalCode: z.string().trim().min(1).max(32),
  country: z.string().trim().min(1).max(80),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactRelationship: z.string().trim().max(80).optional(),
  emergencyContactPhone: optionalPhone,
  internalNotes: z.string().trim().max(4000).optional(),
  subjectAssignments: z.array(subjectAssignmentInput).optional(),
  sectionAssignments: z.array(sectionAssignmentInput).optional(),
  classTeacherAssignments: z.array(classTeacherAssignmentInput).optional(),
  enablePortalAccount: z.boolean().optional(),
  draftId: z.string().uuid().optional(),
  clientSubmitKey: z.string().trim().min(8).max(128).optional(),
}

export const teacherCreateSchema = z.object(teacherCoreFields)

export const teacherUpdateSchema = z.object({
  employeeId: z.string().trim().min(1).max(64).optional(),
  firstName: z.string().trim().min(1).max(80).optional(),
  middleName: z.string().trim().max(80).nullable().optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  dateOfBirth: isoDate.nullable().optional(),
  gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).nullable().optional(),
  bloodGroup: z.string().trim().max(8).nullable().optional(),
  photoUploadId: z.string().uuid().nullable().optional(),
  personalEmail: z.string().trim().email().optional().or(z.literal("")).nullable().optional(),
  personalPhone: optionalPhone.nullable().optional(),
  personalPhoneAlt: optionalPhone.nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  designation: z.string().trim().min(1).max(120).optional(),
  employmentType: z.enum(["full_time", "part_time", "contract", "temporary"]).optional(),
  employmentStatus: z.enum(["active", "on_leave", "inactive"]).optional(),
  joiningDate: isoDate.optional(),
  reportingManagerId: z.string().uuid().nullable().optional(),
  workEmail: z.string().trim().email().optional(),
  workPhone: optionalPhone.nullable().optional(),
  qualification: z.string().trim().max(200).nullable().optional(),
  specialization: z.string().trim().max(200).nullable().optional(),
  yearsExperience: z.number().int().min(0).max(80).nullable().optional(),
  addressLine1: z.string().trim().min(1).max(200).optional(),
  addressLine2: z.string().trim().max(200).nullable().optional(),
  city: z.string().trim().min(1).max(120).optional(),
  state: z.string().trim().min(1).max(120).optional(),
  postalCode: z.string().trim().min(1).max(32).optional(),
  country: z.string().trim().min(1).max(80).optional(),
  emergencyContactName: z.string().trim().max(120).nullable().optional(),
  emergencyContactRelationship: z.string().trim().max(80).nullable().optional(),
  emergencyContactPhone: optionalPhone.nullable().optional(),
  internalNotes: z.string().trim().max(4000).nullable().optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  subjectAssignments: z.array(subjectAssignmentInput).optional(),
  sectionAssignments: z.array(sectionAssignmentInput).optional(),
  classTeacherAssignments: z.array(classTeacherAssignmentInput).optional(),
})

export const teacherDirectoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  academicYearId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  employmentType: z.enum(["full_time", "part_time", "contract", "temporary"]).optional(),
  employmentStatus: z.enum(["active", "on_leave", "inactive"]).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  subjectId: z.string().uuid().optional(),
  assignedSectionId: z.string().uuid().optional(),
  classTeacherSectionId: z.string().uuid().optional(),
  sort: z.enum(["name", "created", "employeeId"]).optional(),
  direction: z.enum(["asc", "desc"]).optional(),
})

const teacherDraftFields = {
  employeeId: teacherCoreFields.employeeId,
  firstName: teacherCoreFields.firstName.optional(),
  middleName: teacherCoreFields.middleName,
  lastName: teacherCoreFields.lastName.optional(),
  dateOfBirth: teacherCoreFields.dateOfBirth,
  gender: teacherCoreFields.gender,
  bloodGroup: teacherCoreFields.bloodGroup,
  photoUploadId: teacherCoreFields.photoUploadId,
  personalEmail: teacherCoreFields.personalEmail,
  personalPhone: teacherCoreFields.personalPhone,
  personalPhoneAlt: teacherCoreFields.personalPhoneAlt,
  departmentId: teacherCoreFields.departmentId,
  designation: teacherCoreFields.designation.optional(),
  employmentType: teacherCoreFields.employmentType,
  employmentStatus: teacherCoreFields.employmentStatus,
  joiningDate: teacherCoreFields.joiningDate.optional(),
  reportingManagerId: teacherCoreFields.reportingManagerId,
  workEmail: z.string().trim().email().optional(),
  workPhone: teacherCoreFields.workPhone,
  qualification: teacherCoreFields.qualification,
  specialization: teacherCoreFields.specialization,
  yearsExperience: teacherCoreFields.yearsExperience,
  addressLine1: teacherCoreFields.addressLine1.optional(),
  addressLine2: teacherCoreFields.addressLine2,
  city: teacherCoreFields.city.optional(),
  state: teacherCoreFields.state.optional(),
  postalCode: teacherCoreFields.postalCode.optional(),
  country: teacherCoreFields.country.optional(),
  emergencyContactName: teacherCoreFields.emergencyContactName,
  emergencyContactRelationship: teacherCoreFields.emergencyContactRelationship,
  emergencyContactPhone: teacherCoreFields.emergencyContactPhone,
  internalNotes: teacherCoreFields.internalNotes,
  subjectAssignments: z.array(subjectAssignmentInput).optional(),
  sectionAssignments: z.array(sectionAssignmentInput).optional(),
  classTeacherAssignments: z.array(classTeacherAssignmentInput).optional(),
  enablePortalAccount: teacherCoreFields.enablePortalAccount,
  draftId: teacherCoreFields.draftId,
  clientSubmitKey: teacherCoreFields.clientSubmitKey,
}

export const teacherDraftPayloadSchema = z.object(teacherDraftFields)

export const teacherDraftSaveSchema = z.object({
  payload: teacherDraftPayloadSchema,
})

export type TeacherCreate = z.infer<typeof teacherCreateSchema>
export type TeacherUpdate = z.infer<typeof teacherUpdateSchema>
export type TeacherDirectoryQuery = z.infer<typeof teacherDirectoryQuerySchema>
export type TeacherDraftPayload = z.infer<typeof teacherDraftPayloadSchema>
export type SubjectAssignmentInput = z.infer<typeof subjectAssignmentInput>
export type SectionAssignmentInput = z.infer<typeof sectionAssignmentInput>
export type ClassTeacherAssignmentInput = z.infer<typeof classTeacherAssignmentInput>