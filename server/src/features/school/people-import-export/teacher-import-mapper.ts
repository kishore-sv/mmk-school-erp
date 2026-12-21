import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { getDb } from "../../../db"
import { academicYears, grades, schoolDepartments, sections, staffAccounts, staffProfiles, subjects } from "../../../db/schema"
import { assertPasswordPolicy } from "../../platform/auth/password"
import { parseImportDate } from "../../../lib/spreadsheet/dates"
import { parseOptionalImportPhotoUrl } from "../../../lib/spreadsheet/import-photo-url"
import { parseBooleanCell, requireEnum, resolveByCodeOrName } from "../../../lib/spreadsheet/resolve-academic"
import { normalizeTeacherLoginUsername } from "../teachers/teacher-credentials"
import { teacherCreateSchema } from "../teachers/teachers.schemas"
import type { TeacherCreate } from "../teachers/teachers.schemas"

import { TEACHER_IMPORT_HEADERS } from "./fields"
import type { ImportIssue } from "./student-import-mapper"

const GENDER_VALUES = ["female", "male", "other", "prefer_not_to_say"] as const
const EMPLOYMENT_TYPE = ["full_time", "part_time", "contract", "temporary"] as const
const EMPLOYMENT_STATUS = ["active", "on_leave", "inactive"] as const

export type TeacherMappedRow = {
  body: TeacherCreate
  initialPassword?: string
  photoUrl?: string
  previewLabel: string
}

export type TeacherRowValidation = {
  status: "valid" | "warning" | "error" | "duplicate"
  issues: ImportIssue[]
  mapped?: TeacherMappedRow
}

export type TeacherImportContext = {
  years: Array<{ id: string; name: string; code: string; status: string }>
  grades: Array<{ id: string; name: string; code: string }>
  sections: Array<{ id: string; name: string; code: string; academicYearId: string; gradeId: string }>
  subjects: Array<{ id: string; name: string; code: string }>
  departments: Array<{ id: string; name: string; code: string; status: string }>
  employeeIds: Set<string>
  portalUsernames: Set<string>
  employeeIdToStaffId: Map<string, string>
}

export async function loadTeacherImportContext(schoolId: string): Promise<TeacherImportContext> {
  const db = getDb()
  const [years, gradeRows, sectionRows, subjectRows, deptRows, staffRows, accountRows] = await Promise.all([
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
    db.select({ id: subjects.id, name: subjects.name, code: subjects.code }).from(subjects).where(eq(subjects.schoolId, schoolId)),
    db
      .select({ id: schoolDepartments.id, name: schoolDepartments.name, code: schoolDepartments.code, status: schoolDepartments.status })
      .from(schoolDepartments)
      .where(eq(schoolDepartments.schoolId, schoolId)),
    db
      .select({ id: staffProfiles.id, employeeId: staffProfiles.employeeId })
      .from(staffProfiles)
      .where(eq(staffProfiles.schoolId, schoolId)),
    db.select({ loginUsername: staffAccounts.loginUsername }).from(staffAccounts).where(eq(staffAccounts.schoolId, schoolId)),
  ])

  return {
    years,
    grades: gradeRows,
    sections: sectionRows,
    subjects: subjectRows,
    departments: deptRows,
    employeeIds: new Set(staffRows.map((r) => r.employeeId.trim().toLowerCase())),
    portalUsernames: new Set(accountRows.map((r) => r.loginUsername.toLowerCase())),
    employeeIdToStaffId: new Map(staffRows.map((r) => [r.employeeId.trim().toLowerCase(), r.id])),
  }
}

function cell(row: Record<string, string>, key: string): string {
  const lower = key.toLowerCase()
  for (const [k, v] of Object.entries(row)) {
    if (k.trim().toLowerCase() === lower) {
      return (v ?? "").trim()
    }
  }
  return ""
}

function parseSubjectAssignments(row: Record<string, string>, ctx: TeacherImportContext, issues: ImportIssue[]) {
  const subjectAssignments: NonNullable<TeacherCreate["subjectAssignments"]> = []
  for (let n = 1; n <= 5; n++) {
    const base = `subject${n}_`
    const yearVal = cell(row, `${base}academic_year`)
    const subjectVal = cell(row, `${base}subject`)
    if (!yearVal && !subjectVal) {
      continue
    }
    if (!yearVal || !subjectVal) {
      issues.push({ message: `Subject assignment ${n} needs academic year and subject.`, severity: "error" })
      continue
    }
    const yearRes = resolveByCodeOrName(ctx.years, yearVal, "Academic year")
    const subjectRes = resolveByCodeOrName(ctx.subjects, subjectVal, "Subject")
    if ("error" in yearRes) {
      issues.push({ field: `${base}academic_year`, message: yearRes.error, severity: "error" })
      continue
    }
    if ("error" in subjectRes) {
      issues.push({ field: `${base}subject`, message: subjectRes.error, severity: "error" })
      continue
    }
    let gradeId: string | undefined
    let sectionId: string | undefined
    const gradeVal = cell(row, `${base}grade`)
    const sectionVal = cell(row, `${base}section`)
    if (gradeVal) {
      const gradeRes = resolveByCodeOrName(ctx.grades, gradeVal, "Grade")
      if ("error" in gradeRes) {
        issues.push({ field: `${base}grade`, message: gradeRes.error, severity: "error" })
      } else {
        gradeId = gradeRes.id
      }
    }
    if (sectionVal && gradeId) {
      const pool = ctx.sections.filter((s) => s.academicYearId === yearRes.id && s.gradeId === gradeId)
      const sectionRes = resolveByCodeOrName(pool, sectionVal, "Section")
      if ("error" in sectionRes) {
        issues.push({ field: `${base}section`, message: sectionRes.error, severity: "error" })
      } else {
        sectionId = sectionRes.id
      }
    }
    subjectAssignments.push({
      academicYearId: yearRes.id,
      subjectId: subjectRes.id,
      gradeId,
      sectionId,
      isPrimary: parseBooleanCell(cell(row, `${base}is_primary`), false),
    })
  }
  return subjectAssignments
}

function parseSectionLikeAssignments(
  row: Record<string, string>,
  ctx: TeacherImportContext,
  issues: ImportIssue[],
  prefix: "section" | "class_teacher",
  max: number,
) {
  const items: Array<{ academicYearId: string; gradeId: string; sectionId: string }> = []
  for (let n = 1; n <= max; n++) {
    const base = `${prefix}${n}_`
    const yearVal = cell(row, `${base}academic_year`)
    const gradeVal = cell(row, `${base}grade`)
    const sectionVal = cell(row, `${base}section`)
    if (!yearVal && !gradeVal && !sectionVal) {
      continue
    }
    if (!yearVal || !gradeVal || !sectionVal) {
      const label = prefix === "class_teacher" ? "Class teacher" : "Section"
      issues.push({
        message: `${label} assignment ${n} is optional; when used, provide academic year, grade, and section together.`,
        severity: "error",
      })
      continue
    }
    const yearRes = resolveByCodeOrName(ctx.years, yearVal, "Academic year")
    const gradeRes = resolveByCodeOrName(ctx.grades, gradeVal, "Grade")
    if ("error" in yearRes) {
      issues.push({ field: `${base}academic_year`, message: yearRes.error, severity: "error" })
      continue
    }
    if ("error" in gradeRes) {
      issues.push({ field: `${base}grade`, message: gradeRes.error, severity: "error" })
      continue
    }
    const pool = ctx.sections.filter((s) => s.academicYearId === yearRes.id && s.gradeId === gradeRes.id)
    const sectionRes = resolveByCodeOrName(pool, sectionVal, "Section")
    if ("error" in sectionRes) {
      issues.push({ field: `${base}section`, message: sectionRes.error, severity: "error" })
      continue
    }
    items.push({ academicYearId: yearRes.id, gradeId: gradeRes.id, sectionId: sectionRes.id })
  }
  return items
}

export function validateTeacherImportRow(
  row: Record<string, string>,
  rowNumber: number,
  ctx: TeacherImportContext,
  fileEmailSeen: Map<string, number>,
  fileEmployeeSeen: Map<string, number>,
): TeacherRowValidation {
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

  const designation = cell(row, "designation")
  if (!designation) {
    issues.push({ field: "designation", message: "Designation is required.", severity: "error" })
  }

  const joiningParsed = parseImportDate(cell(row, "joining_date"))
  if ("error" in joiningParsed) {
    issues.push({ field: "joining_date", message: joiningParsed.error, severity: "error" })
  }

  const workEmail = cell(row, "work_email")
  if (!workEmail) {
    issues.push({ field: "work_email", message: "Work email is required.", severity: "error" })
  } else if (!z.string().email().safeParse(workEmail).success) {
    issues.push({ field: "work_email", message: "Enter a valid work email.", severity: "error" })
  } else {
    const username = normalizeTeacherLoginUsername(workEmail)
    if (ctx.portalUsernames.has(username)) {
      issues.push({ field: "work_email", message: "Email is already registered for a teacher portal account.", severity: "error" })
    }
    const emailKey = username
    const prior = fileEmailSeen.get(emailKey)
    if (prior !== undefined) {
      issues.push({ field: "work_email", message: `Duplicate work email in file (row ${prior}).`, severity: "error" })
    } else {
      fileEmailSeen.set(emailKey, rowNumber)
    }
  }

  const employeeId = cell(row, "employee_id")
  if (employeeId) {
    const eKey = employeeId.trim().toLowerCase()
    if (ctx.employeeIds.has(eKey)) {
      issues.push({ field: "employee_id", message: "Employee ID is already in use.", severity: "error" })
    }
    const prior = fileEmployeeSeen.get(eKey)
    if (prior !== undefined) {
      issues.push({ field: "employee_id", message: `Duplicate employee ID in file (row ${prior}).`, severity: "error" })
    } else {
      fileEmployeeSeen.set(eKey, rowNumber)
    }
  }

  let dobIso: string | undefined
  const dobRaw = cell(row, "date_of_birth")
  if (dobRaw) {
    const dobParsed = parseImportDate(dobRaw)
    if ("error" in dobParsed) {
      issues.push({ field: "date_of_birth", message: dobParsed.error, severity: "error" })
    } else {
      dobIso = dobParsed.iso
    }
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

  let departmentId: string | null | undefined
  const deptVal = cell(row, "department")
  if (deptVal) {
    const res = resolveByCodeOrName(
      ctx.departments.filter((d) => d.status === "active"),
      deptVal,
      "Department",
    )
    if ("error" in res) {
      issues.push({ field: "department", message: res.error, severity: "error" })
    } else {
      departmentId = res.id
    }
  }

  let reportingManagerId: string | null | undefined
  const mgrEmp = cell(row, "reporting_manager_employee_id")
  if (mgrEmp) {
    const id = ctx.employeeIdToStaffId.get(mgrEmp.trim().toLowerCase())
    if (!id) {
      issues.push({ field: "reporting_manager_employee_id", message: "Reporting manager employee ID was not found.", severity: "error" })
    } else {
      reportingManagerId = id
    }
  }

  let gender: (typeof GENDER_VALUES)[number] | undefined
  const genderRaw = cell(row, "gender")
  if (genderRaw) {
    const g = requireEnum(genderRaw, GENDER_VALUES, "gender")
    if (typeof g === "object" && "error" in g) {
      issues.push({ field: "gender", message: g.error, severity: "error" })
    } else {
      gender = g
    }
  }

  let employmentType: (typeof EMPLOYMENT_TYPE)[number] | undefined
  const etRaw = cell(row, "employment_type")
  if (etRaw) {
    const et = requireEnum(etRaw, EMPLOYMENT_TYPE, "employment type")
    if (typeof et === "object" && "error" in et) {
      issues.push({ field: "employment_type", message: et.error, severity: "error" })
    } else {
      employmentType = et
    }
  }

  let employmentStatus: (typeof EMPLOYMENT_STATUS)[number] | undefined
  const esRaw = cell(row, "employment_status")
  if (esRaw) {
    const es = requireEnum(esRaw, EMPLOYMENT_STATUS, "employment status")
    if (typeof es === "object" && "error" in es) {
      issues.push({ field: "employment_status", message: es.error, severity: "error" })
    } else {
      employmentStatus = es
    }
  }

  const yearsExpRaw = cell(row, "years_experience")
  let yearsExperience: number | undefined
  if (yearsExpRaw) {
    const n = Number(yearsExpRaw)
    if (!Number.isInteger(n) || n < 0 || n > 80) {
      issues.push({ field: "years_experience", message: "Years of experience must be between 0 and 80.", severity: "error" })
    } else {
      yearsExperience = n
    }
  }

  const enablePortalAccount = parseBooleanCell(cell(row, "create_portal_account"), true) ?? true
  const teacherPassword = cell(row, "teacher_password")
  let initialPassword: string | undefined
  if (teacherPassword) {
    try {
      assertPasswordPolicy(teacherPassword)
      initialPassword = teacherPassword
    } catch {
      issues.push({ field: "teacher_password", message: "Use at least 8 characters with a letter and a number.", severity: "error" })
    }
  }

  const subjectAssignments = parseSubjectAssignments(row, ctx, issues)
  const sectionAssignments = parseSectionLikeAssignments(row, ctx, issues, "section", 3)
  const classTeacherAssignments = parseSectionLikeAssignments(row, ctx, issues, "class_teacher", 3)

  const hasError = issues.some((i) => i.severity === "error")
  if (hasError) {
    const isDuplicate = issues.some((m) => m.message.includes("already") || m.message.includes("Duplicate"))
    return { status: isDuplicate ? "duplicate" : "error", issues }
  }

  if (!("error" in joiningParsed) && workEmail && designation) {
    const body: TeacherCreate = {
      firstName,
      middleName: cell(row, "middle_name") || undefined,
      lastName,
      dateOfBirth: dobIso,
      gender,
      bloodGroup: cell(row, "blood_group") || undefined,
      personalEmail: cell(row, "personal_email") || undefined,
      personalPhone: cell(row, "personal_phone") || undefined,
      personalPhoneAlt: cell(row, "personal_phone_alt") || undefined,
      employeeId: employeeId || undefined,
      designation,
      departmentId: departmentId ?? null,
      employmentType,
      employmentStatus,
      joiningDate: joiningParsed.iso,
      reportingManagerId: reportingManagerId ?? null,
      workEmail,
      workPhone: cell(row, "work_phone") || undefined,
      qualification: cell(row, "qualification") || undefined,
      specialization: cell(row, "specialization") || undefined,
      yearsExperience,
      addressLine1,
      addressLine2: cell(row, "address_line_2") || undefined,
      city,
      state,
      postalCode,
      country,
      emergencyContactName: cell(row, "emergency_contact_name") || undefined,
      emergencyContactRelationship: cell(row, "emergency_contact_relationship") || undefined,
      emergencyContactPhone: cell(row, "emergency_contact_phone") || undefined,
      internalNotes: cell(row, "internal_notes") || undefined,
      subjectAssignments: subjectAssignments.length ? subjectAssignments : undefined,
      sectionAssignments: sectionAssignments.length ? sectionAssignments : undefined,
      classTeacherAssignments: classTeacherAssignments.length ? classTeacherAssignments : undefined,
      enablePortalAccount,
    }

    const parsed = teacherCreateSchema.safeParse(body)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        issues.push({ message: issue.message, severity: "error" })
      }
      return { status: "error", issues }
    }

    return {
      status: issues.some((i) => i.severity === "warning") ? "warning" : "valid",
      issues,
      mapped: {
        body: parsed.data,
        initialPassword,
        photoUrl,
        previewLabel: [firstName, lastName].filter(Boolean).join(" "),
      },
    }
  }

  return { status: "error", issues }
}

export function requiredTeacherImportHeaders(): readonly string[] {
  return TEACHER_IMPORT_HEADERS
}