import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { getDb } from "../../../db"
import {
  academicYears,
  grades,
  parentProfiles,
  sections,
  studentEnrollments,
  students,
} from "../../../db/schema"
import { assertPasswordPolicy } from "../../platform/auth/password"
import { parseImportDate } from "../../../lib/spreadsheet/dates"
import { parseOptionalImportPhotoUrl } from "../../../lib/spreadsheet/import-photo-url"
import { parseBooleanCell, requireEnum, resolveByCodeOrName } from "../../../lib/spreadsheet/resolve-academic"
import { guardianInputSchema, studentCreateSchema } from "../students/students.schemas"
import type { StudentCreate } from "../students/students.schemas"

import { STUDENT_IMPORT_HEADERS } from "./fields"

const GENDER_VALUES = ["female", "male", "other", "prefer_not_to_say"] as const
const RELATIONSHIP_VALUES = ["father", "mother", "guardian", "grandparent", "other"] as const

export type ImportIssue = { field?: string; message: string; severity: "error" | "warning" }

export type StudentMappedRow = {
  body: StudentCreate
  initialPassword?: string
  photoUrl?: string
  previewLabel: string
  parentsToCreate: number
  parentsToLink: number
}

export type StudentRowValidation = {
  status: "valid" | "warning" | "error" | "duplicate"
  issues: ImportIssue[]
  mapped?: StudentMappedRow
}

export type StudentImportContext = {
  years: Array<{ id: string; name: string; code: string; status: string }>
  grades: Array<{ id: string; name: string; code: string }>
  sections: Array<{ id: string; name: string; code: string; academicYearId: string; gradeId: string }>
  existingAdmissionNumbers: Set<string>
  existingRollKeys: Set<string>
  existingParentPhones: Set<string>
  existingStudentIdentity: Array<{ admissionNumber: string | null; firstName: string; lastName: string; dob: string }>
}

export async function loadStudentImportContext(schoolId: string): Promise<StudentImportContext> {
  const db = getDb()
  const [years, gradeRows, sectionRows, admissionRows, rollRows, parentPhoneRows, studentRows] = await Promise.all([
    db
      .select({ id: academicYears.id, name: academicYears.name, code: academicYears.code, status: academicYears.status })
      .from(academicYears)
      .where(eq(academicYears.schoolId, schoolId)),
    db.select({ id: grades.id, name: grades.name, code: grades.code }).from(grades).where(eq(grades.schoolId, schoolId)),
    db
      .select({
        id: sections.id,
        name: sections.name,
        code: sections.code,
        academicYearId: sections.academicYearId,
        gradeId: sections.gradeId,
      })
      .from(sections)
      .where(eq(sections.schoolId, schoolId)),
    db
      .select({ admissionNumber: students.admissionNumber })
      .from(students)
      .where(and(eq(students.schoolId, schoolId))),
    db
      .select({
        academicYearId: studentEnrollments.academicYearId,
        sectionId: studentEnrollments.sectionId,
        rollNumber: studentEnrollments.rollNumber,
      })
      .from(studentEnrollments)
      .where(and(eq(studentEnrollments.schoolId, schoolId), eq(studentEnrollments.status, "active"))),
    db.select({ phone: parentProfiles.phone }).from(parentProfiles).where(eq(parentProfiles.schoolId, schoolId)),
    db
      .select({
        admissionNumber: students.admissionNumber,
        firstName: students.firstName,
        lastName: students.lastName,
        dob: students.dateOfBirth,
      })
      .from(students)
      .where(eq(students.schoolId, schoolId)),
  ])

  return {
    years,
    grades: gradeRows,
    sections: sectionRows,
    existingAdmissionNumbers: new Set(
      admissionRows.map((r) => r.admissionNumber?.trim().toLowerCase()).filter(Boolean) as string[],
    ),
    existingRollKeys: new Set(rollRows.map((r) => `${r.academicYearId}:${r.sectionId}:${r.rollNumber.trim()}`)),
    existingParentPhones: new Set(parentPhoneRows.map((r) => r.phone.trim())),
    existingStudentIdentity: studentRows.map((r) => ({
      admissionNumber: r.admissionNumber,
      firstName: r.firstName,
      lastName: r.lastName,
      dob: String(r.dob),
    })),
  }
}

function cell(row: Record<string, string>, key: string): string {
  const lower = key.toLowerCase()
  for (const [k, v] of Object.entries(row)) {
    if (k.trim().toLowerCase() === lower) {
      return v ?? ""
    }
  }
  return ""
}

function parseGuardians(row: Record<string, string>, issues: ImportIssue[]) {
  const guardians: z.infer<typeof guardianInputSchema>[] = []
  let parentsToCreate = 0
  let parentsToLink = 0
  for (let n = 1; n <= 20; n++) {
    const prefix = `parent${n}_`
    const fullName = cell(row, `${prefix}full_name`)
    const phone = cell(row, `${prefix}phone`)
    if (!fullName && !phone) {
      if (n === 1) {
        continue
      }
      break
    }
    if (!fullName) {
      issues.push({ field: `${prefix}full_name`, message: "Guardian full name is required.", severity: "error" })
    }
    if (!phone) {
      issues.push({ field: `${prefix}phone`, message: "Guardian phone is required.", severity: "error" })
    }
    const relRaw = cell(row, `${prefix}relationship`) || "guardian"
    const rel = requireEnum(relRaw, RELATIONSHIP_VALUES, "relationship")
    if (typeof rel === "object" && "error" in rel) {
      issues.push({ field: `${prefix}relationship`, message: rel.error, severity: "error" })
    }
    guardians.push({
      fullName: fullName || "",
      relationshipType: (typeof rel === "string" ? rel : "guardian") as (typeof RELATIONSHIP_VALUES)[number],
      phone: phone || "",
      phoneAlt: cell(row, `${prefix}alternate_phone`) || undefined,
      email: cell(row, `${prefix}email`) || undefined,
      occupation: cell(row, `${prefix}occupation`) || undefined,
      isPrimary: parseBooleanCell(cell(row, `${prefix}is_primary`), n === 1),
      isEmergencyContact: parseBooleanCell(cell(row, `${prefix}is_emergency_contact`), false),
    })
  }
  return { guardians, parentsToCreate, parentsToLink }
}

export function validateStudentImportRow(
  row: Record<string, string>,
  rowNumber: number,
  ctx: StudentImportContext,
  fileAdmissionSeen: Map<string, number>,
  fileRollSeen: Map<string, number>,
): StudentRowValidation {
  const issues: ImportIssue[] = []

  const firstName = cell(row, "first_name")
  const lastName = cell(row, "last_name")
  if (!firstName) {
    issues.push({ field: "first_name", message: "First name is required.", severity: "error" })
  }
  if (!lastName) {
    issues.push({ field: "last_name", message: "Last name is required.", severity: "error" })
  }

  const photoUrl = parseOptionalImportPhotoUrl(cell(row, "photo_url"), issues)

  const dobParsed = parseImportDate(cell(row, "date_of_birth"))
  if ("error" in dobParsed) {
    issues.push({ field: "date_of_birth", message: dobParsed.error, severity: "error" })
  }

  const yearRes = resolveByCodeOrName(
    ctx.years.filter((y) => y.status === "active" || y.status === "upcoming"),
    cell(row, "academic_year"),
    "Academic year",
  )
  let academicYearId = ""
  if ("error" in yearRes) {
    issues.push({ field: "academic_year", message: yearRes.error, severity: "error" })
  } else {
    academicYearId = yearRes.id
  }

  const gradeRes = resolveByCodeOrName(ctx.grades, cell(row, "grade"), "Grade")
  let gradeId = ""
  if ("error" in gradeRes) {
    issues.push({ field: "grade", message: gradeRes.error, severity: "error" })
  } else {
    gradeId = gradeRes.id
  }

  const sectionPool =
    academicYearId && gradeId
      ? ctx.sections.filter((s) => s.academicYearId === academicYearId && s.gradeId === gradeId)
      : ctx.sections
  const sectionRes = resolveByCodeOrName(sectionPool, cell(row, "section"), "Section")
  let sectionId = ""
  if ("error" in sectionRes) {
    issues.push({ field: "section", message: sectionRes.error, severity: "error" })
  } else {
    sectionId = sectionRes.id
  }

  const rollNumber = cell(row, "roll_number")
  if (!rollNumber) {
    issues.push({ field: "roll_number", message: "Roll number is required.", severity: "error" })
  }

  const addressLine1 = cell(row, "address_line_1")
  const city = cell(row, "city")
  const state = cell(row, "state")
  const postalCode = cell(row, "postal_code")
  const country = cell(row, "country") || "India"
  if (!addressLine1) {
    issues.push({ field: "address_line_1", message: "Address line 1 is required.", severity: "error" })
  }
  if (!city) {
    issues.push({ field: "city", message: "City is required.", severity: "error" })
  }
  if (!state) {
    issues.push({ field: "state", message: "State is required.", severity: "error" })
  }
  if (!postalCode) {
    issues.push({ field: "postal_code", message: "Postal code is required.", severity: "error" })
  }

  const { guardians: rawGuardians } = parseGuardians(row, issues)
  if (rawGuardians.length === 0) {
    issues.push({ message: "At least one parent or guardian is required.", severity: "error" })
  }

  let parentsToCreate = 0
  let parentsToLink = 0
  for (const g of rawGuardians) {
    if (g.phone && ctx.existingParentPhones.has(g.phone.trim())) {
      parentsToLink++
    } else if (g.phone) {
      parentsToCreate++
    }
  }

  const genderRaw = cell(row, "gender")
  let gender: (typeof GENDER_VALUES)[number] | undefined
  if (genderRaw) {
    const g = requireEnum(genderRaw, GENDER_VALUES, "gender")
    if (typeof g === "object" && "error" in g) {
      issues.push({ field: "gender", message: g.error, severity: "error" })
    } else {
      gender = g
    }
  }

  const enablePortalAccount = parseBooleanCell(cell(row, "create_portal_account"), true) ?? true
  const studentPassword = cell(row, "student_password")
  let initialPassword: string | undefined
  if (studentPassword) {
    try {
      assertPasswordPolicy(studentPassword)
      initialPassword = studentPassword
    } catch {
      issues.push({ field: "student_password", message: "Use at least 8 characters with a letter and a number.", severity: "error" })
    }
  }

  const admissionNumber = cell(row, "admission_number")
  if (admissionNumber) {
    const key = admissionNumber.trim().toLowerCase()
    if (ctx.existingAdmissionNumbers.has(key)) {
      issues.push({ field: "admission_number", message: "Admission number is already in use.", severity: "error" })
    }
    const priorRow = fileAdmissionSeen.get(key)
    if (priorRow !== undefined) {
      issues.push({ field: "admission_number", message: `Duplicate admission number in file (row ${priorRow}).`, severity: "error" })
    } else {
      fileAdmissionSeen.set(key, rowNumber)
    }
  }

  if (academicYearId && sectionId && rollNumber) {
    const rollKey = `${academicYearId}:${sectionId}:${rollNumber.trim()}`
    if (ctx.existingRollKeys.has(rollKey)) {
      issues.push({ field: "roll_number", message: "Roll number is already assigned in this class and academic year.", severity: "error" })
    }
    const priorRoll = fileRollSeen.get(rollKey)
    if (priorRoll !== undefined) {
      issues.push({ field: "roll_number", message: `Duplicate roll number in file (row ${priorRoll}).`, severity: "error" })
    } else {
      fileRollSeen.set(rollKey, rowNumber)
    }
  }

  if (!("error" in dobParsed) && firstName && lastName) {
    const match = ctx.existingStudentIdentity.find(
      (s) =>
        s.firstName.toLowerCase() === firstName.toLowerCase() &&
        s.lastName.toLowerCase() === lastName.toLowerCase() &&
        s.dob === dobParsed.iso,
    )
    if (match) {
      issues.push({ message: "A student with the same name and date of birth already exists.", severity: "warning" })
    }
  }

  const hasError = issues.some((i) => i.severity === "error")
  const hasDuplicateOnly =
    issues.length > 0 &&
    issues.every((i) => i.message.includes("already") || i.message.includes("Duplicate"))
  if (hasError) {
    const isDuplicate = issues.some((m) => m.message.includes("already") || m.message.includes("Duplicate"))
    return {
      status: isDuplicate ? "duplicate" : "error",
      issues,
      mapped: undefined,
    }
  }

  if (!("error" in dobParsed) && academicYearId && gradeId && sectionId && rollNumber && rawGuardians.length > 0) {
    const body: StudentCreate = {
      firstName,
      middleName: cell(row, "middle_name") || undefined,
      lastName,
      dateOfBirth: dobParsed.iso,
      gender,
      bloodGroup: cell(row, "blood_group") || undefined,
      admissionNumber: admissionNumber || undefined,
      nationality: cell(row, "nationality") || undefined,
      motherTongue: cell(row, "mother_tongue") || undefined,
      previousSchool: cell(row, "previous_school") || undefined,
      internalNotes: cell(row, "internal_notes") || undefined,
      casteCategory: cell(row, "caste_category") || undefined,
      casteSubcategory: cell(row, "caste_subcategory") || undefined,
      community: cell(row, "community") || undefined,
      addressLine1,
      addressLine2: cell(row, "address_line_2") || undefined,
      city,
      state,
      postalCode,
      country,
      academicYearId,
      gradeId,
      sectionId,
      rollNumber,
      guardians: rawGuardians,
      enablePortalAccount,
    }
    const parsed = studentCreateSchema.safeParse(body)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        issues.push({ message: issue.message, severity: "error" })
      }
      return { status: "error", issues }
    }

    const previewLabel = [firstName, lastName].filter(Boolean).join(" ")
    const hasWarning = issues.some((i) => i.severity === "warning")
    return {
      status: hasDuplicateOnly ? "duplicate" : hasWarning ? "warning" : "valid",
      issues,
      mapped: {
        body: parsed.data,
        initialPassword,
        photoUrl,
        previewLabel,
        parentsToCreate,
        parentsToLink,
      },
    }
  }

  return { status: hasDuplicateOnly ? "duplicate" : "error", issues }
}

export function requiredStudentImportHeaders(): readonly string[] {
  return STUDENT_IMPORT_HEADERS
}