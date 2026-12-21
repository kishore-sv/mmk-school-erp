import { and, asc, eq, ilike, inArray, or } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  grades,
  guardianRelationships,
  parentProfiles,
  sections,
  studentAccounts,
  studentEnrollments,
  students,
} from "../../../db/schema"
import {
  classTeacherAssignments,
  parentAccounts,
  schoolDepartments,
  staffAccounts,
  staffProfiles,
  teacherSectionAssignments,
  teacherSubjectAssignments,
  subjects,
} from "../../../db/schema"
import { csvWithBom } from "../../../lib/spreadsheet/csv"
import { formatExportDate } from "../../../lib/spreadsheet/dates"
import { writeXlsxWorkbook } from "../../../lib/spreadsheet/xlsx"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { insertSchoolAudit } from "../audit"
import { listStudentIdsForExport, listStudents } from "../students/students.service"
import type { StudentDirectoryQuery } from "../students/students.schemas"
import { listTeachers } from "../teachers/teachers.service"
import type { TeacherDirectoryQuery } from "../teachers/teachers.schemas"

import {
  filterExportColumns,
  PARENT_EXPORT_FIELDS,
  STUDENT_EXPORT_FIELDS,
  TEACHER_EXPORT_FIELDS,
} from "./fields"
import type { parentExportFiltersSchema } from "./people-import-export.schemas"
import type { z } from "zod"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

const EXPORT_PAGE = 200

export async function countStudentExport(school: ResolvedSchool, filters: Partial<StudentDirectoryQuery>) {
  const result = await listStudents(school, { page: 1, pageSize: 1, ...filters })
  return result.pagination.total
}

export async function countTeacherExport(school: ResolvedSchool, filters: Partial<TeacherDirectoryQuery>) {
  const result = await listTeachers(school, { page: 1, pageSize: 1, ...filters })
  return result.pagination.total
}

export async function countParentExport(
  school: ResolvedSchool,
  filters: z.infer<typeof parentExportFiltersSchema>,
) {
  const parentIds = await resolveParentExportIds(school.id, filters)
  return parentIds.length
}

type StudentExportRecord = {
  firstName: string
  middleName: string | null
  lastName: string
  dateOfBirth: string
  gender: string | null
  studentNumber: string
  admissionNumber: string | null
  bloodGroup: string | null
  nationality: string | null
  motherTongue: string | null
  previousSchool: string | null
  status: string
  addressLine1: string
  addressLine2: string | null
  city: string
  state: string
  postalCode: string
  country: string
  casteCategory: string | null
  casteSubcategory: string | null
  community: string | null
  rollNumber: string
  gradeName: string
  sectionName: string
  academicYearName: string
  primaryGuardianName: string | null
  primaryGuardianPhone: string | null
  primaryGuardianEmail: string | null
  portalLoginUsername: string | null
}

async function fetchStudentsForExport(
  school: ResolvedSchool,
  filters: Partial<StudentDirectoryQuery>,
): Promise<StudentExportRecord[]> {
  const db = getDb()
  const allIds: string[] = []
  let page = 1
  let yearId: string | undefined
  for (;;) {
    const batch = await listStudentIdsForExport(school, { ...filters, page, pageSize: EXPORT_PAGE })
    yearId = batch.academicYearId
    allIds.push(...batch.ids)
    if (page >= batch.pagination.totalPages) {
      break
    }
    page++
  }
  if (allIds.length === 0 || !yearId) {
    return []
  }

  const rows = await db
    .select({
      student: students,
      enrollment: studentEnrollments,
      gradeName: grades.name,
      sectionName: sections.name,
      yearName: academicYears.name,
    })
    .from(students)
    .innerJoin(studentEnrollments, eq(studentEnrollments.studentId, students.id))
    .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .innerJoin(academicYears, eq(academicYears.id, studentEnrollments.academicYearId))
    .where(
      and(
        eq(students.schoolId, school.id),
        inArray(students.id, allIds),
        eq(studentEnrollments.academicYearId, yearId),
      ),
    )

  const portalAccounts = await db
    .select({ studentId: studentAccounts.studentId, loginUsername: studentAccounts.loginUsername })
    .from(studentAccounts)
    .where(and(eq(studentAccounts.schoolId, school.id), inArray(studentAccounts.studentId, allIds)))
  const portalMap = new Map(portalAccounts.map((p) => [p.studentId, p.loginUsername]))

  const guardians = await db
    .select({
      studentId: guardianRelationships.studentId,
      name: parentProfiles.fullName,
      phone: parentProfiles.phone,
      email: parentProfiles.email,
    })
    .from(guardianRelationships)
    .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
    .where(
      and(
        eq(guardianRelationships.schoolId, school.id),
        inArray(guardianRelationships.studentId, allIds),
        eq(guardianRelationships.isPrimary, true),
        eq(guardianRelationships.status, "active"),
      ),
    )
  const guardianMap = new Map(guardians.map((g) => [g.studentId, g]))

  return rows.map((row) => {
    const g = guardianMap.get(row.student.id)
    return {
      firstName: row.student.firstName,
      middleName: row.student.middleName,
      lastName: row.student.lastName,
      dateOfBirth: String(row.student.dateOfBirth),
      gender: row.student.gender,
      studentNumber: row.student.studentNumber,
      admissionNumber: row.student.admissionNumber,
      bloodGroup: row.student.bloodGroup,
      nationality: row.student.nationality,
      motherTongue: row.student.motherTongue,
      previousSchool: row.student.previousSchool,
      status: row.student.status,
      addressLine1: row.student.addressLine1,
      addressLine2: row.student.addressLine2,
      city: row.student.city,
      state: row.student.state,
      postalCode: row.student.postalCode,
      country: row.student.country,
      casteCategory: row.student.casteCategory,
      casteSubcategory: row.student.casteSubcategory,
      community: row.student.community,
      rollNumber: row.enrollment.rollNumber,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      academicYearName: row.yearName,
      primaryGuardianName: g?.name ?? null,
      primaryGuardianPhone: g?.phone ?? null,
      primaryGuardianEmail: g?.email ?? null,
      portalLoginUsername: portalMap.get(row.student.id) ?? null,
    }
  })
}

async function fetchTeachersForExport(school: ResolvedSchool, filters: Partial<TeacherDirectoryQuery>) {
  const ids: string[] = []
  let page = 1
  for (;;) {
    const batch = await listTeachers(school, { ...filters, page, pageSize: EXPORT_PAGE })
    ids.push(...batch.teachers.map((t) => t.id))
    if (page >= batch.pagination.totalPages) {
      break
    }
    page++
  }
  if (ids.length === 0) {
    return []
  }
  const db = getDb()
  return db
    .select()
    .from(staffProfiles)
    .where(and(eq(staffProfiles.schoolId, school.id), inArray(staffProfiles.id, ids)))
}

function studentCell(student: StudentExportRecord, key: string): string {
  switch (key) {
    case "first_name":
      return student.firstName ?? ""
    case "middle_name":
      return student.middleName ?? ""
    case "last_name":
      return student.lastName ?? ""
    case "date_of_birth":
      return formatExportDate(student.dateOfBirth)
    case "gender":
      return student.gender ?? ""
    case "student_number":
      return student.studentNumber ?? ""
    case "admission_number":
      return student.admissionNumber ?? ""
    case "roll_number":
      return student.rollNumber ?? ""
    case "academic_year":
      return student.academicYearName ?? ""
    case "grade":
      return student.gradeName ?? ""
    case "section":
      return student.sectionName ?? ""
    case "blood_group":
      return student.bloodGroup ?? ""
    case "nationality":
      return student.nationality ?? ""
    case "mother_tongue":
      return student.motherTongue ?? ""
    case "previous_school":
      return student.previousSchool ?? ""
    case "address_line_1":
      return student.addressLine1 ?? ""
    case "address_line_2":
      return student.addressLine2 ?? ""
    case "city":
      return student.city ?? ""
    case "state":
      return student.state ?? ""
    case "postal_code":
      return student.postalCode ?? ""
    case "country":
      return student.country ?? ""
    case "caste_category":
      return student.casteCategory ?? ""
    case "caste_subcategory":
      return student.casteSubcategory ?? ""
    case "community":
      return student.community ?? ""
    case "status":
      return student.status ?? ""
    case "primary_guardian_name":
      return student.primaryGuardianName ?? ""
    case "primary_guardian_phone":
      return student.primaryGuardianPhone ?? ""
    case "primary_guardian_email":
      return student.primaryGuardianEmail ?? ""
    case "portal_username":
      return student.portalLoginUsername ?? ""
    default:
      return ""
  }
}

export async function exportStudents(
  school: ResolvedSchool,
  adminId: string,
  filters: Partial<StudentDirectoryQuery>,
  columns: string[],
  format: "csv" | "xlsx",
  canSeePortal: boolean,
  meta: Meta,
) {
  const fields = filterExportColumns(STUDENT_EXPORT_FIELDS, columns, canSeePortal)
  if (fields.length === 0) {
    throw new Error("NO_COLUMNS")
  }
  const studentsList = await fetchStudentsForExport(school, filters)
  const headers = fields.map((f) => f.label)
  const keys = fields.map((f) => f.key)
  const dataRows = studentsList.map((s) => keys.map((k) => studentCell(s, k)))

  await auditExport(school.id, adminId, "school.students_exported", meta, { count: studentsList.length, format })

  if (format === "csv") {
    return {
      buffer: csvWithBom([headers, ...dataRows]),
      filename: "students-export.csv",
      contentType: "text/csv; charset=utf-8",
    }
  }
  const buffer = await writeXlsxWorkbook("Students", headers, dataRows)
  return {
    buffer,
    filename: "students-export.xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  }
}

async function loadTeacherExportExtras(schoolId: string, staffIds: string[]) {
  const db = getDb()
  if (staffIds.length === 0) {
    return {
      departments: new Map<string, string>(),
      subjects: new Map<string, string[]>(),
      sections: new Map<string, string[]>(),
      classSections: new Map<string, string[]>(),
      portal: new Map<string, string>(),
    }
  }
  const [depts, subjRows, secRows, classRows, accounts] = await Promise.all([
    db.select({ id: schoolDepartments.id, name: schoolDepartments.name }).from(schoolDepartments).where(eq(schoolDepartments.schoolId, schoolId)),
    db
      .select({
        staffId: teacherSubjectAssignments.staffId,
        subjectName: subjects.name,
      })
      .from(teacherSubjectAssignments)
      .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
      .where(
        and(
          eq(teacherSubjectAssignments.schoolId, schoolId),
          inArray(teacherSubjectAssignments.staffId, staffIds),
          eq(teacherSubjectAssignments.status, "active"),
        ),
      ),
    db
      .select({ staffId: teacherSectionAssignments.staffId, sectionId: teacherSectionAssignments.sectionId })
      .from(teacherSectionAssignments)
      .where(
        and(
          eq(teacherSectionAssignments.schoolId, schoolId),
          inArray(teacherSectionAssignments.staffId, staffIds),
          eq(teacherSectionAssignments.status, "active"),
        ),
      ),
    db
      .select({ staffId: classTeacherAssignments.staffId, sectionId: classTeacherAssignments.sectionId })
      .from(classTeacherAssignments)
      .where(
        and(
          eq(classTeacherAssignments.schoolId, schoolId),
          inArray(classTeacherAssignments.staffId, staffIds),
          eq(classTeacherAssignments.status, "active"),
        ),
      ),
    db
      .select({ staffId: staffAccounts.staffId, loginUsername: staffAccounts.loginUsername })
      .from(staffAccounts)
      .where(and(eq(staffAccounts.schoolId, schoolId), inArray(staffAccounts.staffId, staffIds))),
  ])

  const sectionIds = [...new Set([...secRows, ...classRows].map((r) => r.sectionId))]
  const sectionLabels =
    sectionIds.length > 0
      ? await db
          .select({
            sectionId: sections.id,
            label: sections.name,
            gradeName: grades.name,
          })
          .from(sections)
          .innerJoin(grades, eq(grades.id, sections.gradeId))
          .where(and(eq(sections.schoolId, schoolId), inArray(sections.id, sectionIds)))
      : []

  const sectionLabelMap = new Map(sectionLabels.map((s) => [s.sectionId, `${s.gradeName}-${s.label}`]))

  const subjectsByStaff = new Map<string, string[]>()
  for (const row of subjRows) {
    const list = subjectsByStaff.get(row.staffId) ?? []
    list.push(row.subjectName)
    subjectsByStaff.set(row.staffId, list)
  }

  const sectionsByStaff = new Map<string, string[]>()
  for (const row of secRows) {
    const label = sectionLabelMap.get(row.sectionId) ?? row.sectionId
    const list = sectionsByStaff.get(row.staffId) ?? []
    list.push(label)
    sectionsByStaff.set(row.staffId, list)
  }

  const classByStaff = new Map<string, string[]>()
  for (const row of classRows) {
    const label = sectionLabelMap.get(row.sectionId) ?? row.sectionId
    const list = classByStaff.get(row.staffId) ?? []
    list.push(label)
    classByStaff.set(row.staffId, list)
  }

  return {
    departments: new Map(depts.map((d) => [d.id, d.name])),
    subjects: subjectsByStaff,
    sections: sectionsByStaff,
    classSections: classByStaff,
    portal: new Map(accounts.map((a) => [a.staffId, a.loginUsername])),
  }
}

export async function exportTeachers(
  school: ResolvedSchool,
  adminId: string,
  filters: Partial<TeacherDirectoryQuery>,
  columns: string[],
  format: "csv" | "xlsx",
  canSeePortal: boolean,
  meta: Meta,
) {
  const fields = filterExportColumns(TEACHER_EXPORT_FIELDS, columns, canSeePortal)
  if (fields.length === 0) {
    throw new Error("NO_COLUMNS")
  }
  const teachersList = await fetchTeachersForExport(school, filters)
  const extras = await loadTeacherExportExtras(
    school.id,
    teachersList.map((t) => t.id),
  )

  const keys = fields.map((f) => f.key)
  const headers = fields.map((f) => f.label)
  const dataRows = teachersList.map((t) =>
    keys.map((key) => {
      switch (key) {
        case "first_name":
          return t.firstName ?? ""
        case "middle_name":
          return t.middleName ?? ""
        case "last_name":
          return t.lastName ?? ""
        case "display_name":
          return t.displayName ?? ""
        case "date_of_birth":
          return formatExportDate(t.dateOfBirth ?? undefined)
        case "gender":
          return t.gender ?? ""
        case "employee_id":
          return t.employeeId ?? ""
        case "staff_number":
          return t.staffNumber ?? ""
        case "designation":
          return t.designation ?? ""
        case "department":
          return t.departmentId ? (extras.departments.get(t.departmentId) ?? "") : ""
        case "employment_type":
          return t.employmentType ?? ""
        case "employment_status":
          return t.employmentStatus ?? ""
        case "joining_date":
          return formatExportDate(String(t.joiningDate))
        case "work_email":
          return t.workEmail ?? ""
        case "work_phone":
          return t.workPhone ?? ""
        case "personal_email":
          return t.personalEmail ?? ""
        case "personal_phone":
          return t.personalPhone ?? ""
        case "qualification":
          return t.qualification ?? ""
        case "specialization":
          return t.specialization ?? ""
        case "years_experience":
          return t.yearsExperience != null ? String(t.yearsExperience) : ""
        case "address_line_1":
          return t.addressLine1 ?? ""
        case "city":
          return t.city ?? ""
        case "state":
          return t.state ?? ""
        case "postal_code":
          return t.postalCode ?? ""
        case "country":
          return t.country ?? ""
        case "status":
          return t.status ?? ""
        case "assigned_subjects":
          return (extras.subjects.get(t.id) ?? []).join("; ")
        case "assigned_sections":
          return (extras.sections.get(t.id) ?? []).join("; ")
        case "class_teacher_sections":
          return (extras.classSections.get(t.id) ?? []).join("; ")
        case "portal_username":
          return extras.portal.get(t.id) ?? ""
        default:
          return ""
      }
    }),
  )

  await auditExport(school.id, adminId, "school.teachers_exported", meta, { count: teachersList.length, format })

  if (format === "csv") {
    return {
      buffer: csvWithBom([headers, ...dataRows]),
      filename: "teachers-export.csv",
      contentType: "text/csv; charset=utf-8",
    }
  }
  const buffer = await writeXlsxWorkbook("Teachers", headers, dataRows)
  return {
    buffer,
    filename: "teachers-export.xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  }
}

async function resolveParentExportIds(
  schoolId: string,
  filters: z.infer<typeof parentExportFiltersSchema>,
): Promise<string[]> {
  const db = getDb()
  const baseFilters = [eq(parentProfiles.schoolId, schoolId)]
  if (filters.status) {
    baseFilters.push(eq(parentProfiles.status, filters.status))
  } else {
    baseFilters.push(eq(parentProfiles.status, "active"))
  }

  let ids: string[] | null = null

  if (filters.q) {
    const pattern = `%${filters.q.replace(/[%_]/g, "")}%`
    const parentFieldMatch = await db
      .select({ id: parentProfiles.id })
      .from(parentProfiles)
      .where(
        and(
          ...baseFilters,
          or(
            ilike(parentProfiles.fullName, pattern),
            ilike(parentProfiles.parentNumber, pattern),
            ilike(parentProfiles.phone, pattern),
            ilike(parentProfiles.email, pattern),
          )!,
        ),
      )
    const linkMatches = await db
      .select({ parentProfileId: guardianRelationships.parentProfileId })
      .from(guardianRelationships)
      .innerJoin(students, eq(students.id, guardianRelationships.studentId))
      .leftJoin(
        studentEnrollments,
        and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.status, "active")),
      )
      .where(
        and(
          eq(guardianRelationships.schoolId, schoolId),
          eq(guardianRelationships.status, "active"),
          or(
            ilike(students.displayName, pattern),
            ilike(students.studentNumber, pattern),
            ilike(studentEnrollments.rollNumber, pattern),
          )!,
        ),
      )
    ids = [...new Set([...parentFieldMatch.map((r) => r.id), ...linkMatches.map((r) => r.parentProfileId)])]
    if (ids.length === 0) {
      return []
    }
  }

  if (filters.academicYearId || filters.gradeId || filters.sectionId || filters.relationshipType) {
    const linkFilters = [
      eq(guardianRelationships.schoolId, schoolId),
      eq(guardianRelationships.status, "active"),
    ]
    if (filters.relationshipType) {
      linkFilters.push(eq(guardianRelationships.relationshipType, filters.relationshipType))
    }
    const enrollmentFilters = [eq(studentEnrollments.schoolId, schoolId), eq(studentEnrollments.status, "active")]
    if (filters.academicYearId) {
      enrollmentFilters.push(eq(studentEnrollments.academicYearId, filters.academicYearId))
    }
    if (filters.gradeId) {
      enrollmentFilters.push(eq(studentEnrollments.gradeId, filters.gradeId))
    }
    if (filters.sectionId) {
      enrollmentFilters.push(eq(studentEnrollments.sectionId, filters.sectionId))
    }

    const rows = await db
      .select({ parentProfileId: guardianRelationships.parentProfileId })
      .from(guardianRelationships)
      .innerJoin(studentEnrollments, eq(studentEnrollments.studentId, guardianRelationships.studentId))
      .where(and(...linkFilters, ...enrollmentFilters))
    const linkIds = [...new Set(rows.map((r) => r.parentProfileId))]
    ids = ids ? ids.filter((id) => linkIds.includes(id)) : linkIds
  }

  if (ids) {
    return ids
  }

  const rows = await db.select({ id: parentProfiles.id }).from(parentProfiles).where(and(...baseFilters))
  return rows.map((r) => r.id)
}

type ParentExportRow = {
  parent: typeof parentProfiles.$inferSelect
  portalUsername: string | null
  matchedLinks: Array<{
    studentName: string
    admissionNumber: string | null
    classLabel: string
    relationshipType: string
    isPrimary: boolean
    isEmergencyContact: boolean
  }>
}

async function loadParentExportRows(
  schoolId: string,
  parentIds: string[],
  filters: z.infer<typeof parentExportFiltersSchema>,
): Promise<ParentExportRow[]> {
  const db = getDb()
  if (parentIds.length === 0) {
    return []
  }
  const parents = await db
    .select()
    .from(parentProfiles)
    .where(and(eq(parentProfiles.schoolId, schoolId), inArray(parentProfiles.id, parentIds)))
    .orderBy(asc(parentProfiles.fullName))

  const accounts = await db
    .select({ parentProfileId: parentAccounts.parentProfileId, loginUsername: parentAccounts.loginUsername })
    .from(parentAccounts)
    .where(and(eq(parentAccounts.schoolId, schoolId), inArray(parentAccounts.parentProfileId, parentIds)))
  const portalMap = new Map(accounts.map((a) => [a.parentProfileId, a.loginUsername]))

  const linkRows = await db
    .select({
      parentProfileId: guardianRelationships.parentProfileId,
      relationshipType: guardianRelationships.relationshipType,
      isPrimary: guardianRelationships.isPrimary,
      isEmergencyContact: guardianRelationships.isEmergencyContact,
      studentName: students.displayName,
      admissionNumber: students.admissionNumber,
      gradeName: grades.name,
      sectionName: sections.name,
      academicYearId: studentEnrollments.academicYearId,
      gradeId: studentEnrollments.gradeId,
      sectionId: studentEnrollments.sectionId,
      enrollmentStatus: studentEnrollments.status,
    })
    .from(guardianRelationships)
    .innerJoin(students, eq(students.id, guardianRelationships.studentId))
    .leftJoin(
      studentEnrollments,
      and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.status, "active")),
    )
    .leftJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .leftJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(
      and(
        eq(guardianRelationships.schoolId, schoolId),
        inArray(guardianRelationships.parentProfileId, parentIds),
        eq(guardianRelationships.status, "active"),
      ),
    )

  const matchesFilter = (row: (typeof linkRows)[number]) => {
    if (filters.academicYearId && row.academicYearId !== filters.academicYearId) {
      return false
    }
    if (filters.gradeId && row.gradeId !== filters.gradeId) {
      return false
    }
    if (filters.sectionId && row.sectionId !== filters.sectionId) {
      return false
    }
    if (filters.relationshipType && row.relationshipType !== filters.relationshipType) {
      return false
    }
    return true
  }

  return parents.map((parent) => {
    const links = linkRows.filter((l) => l.parentProfileId === parent.id)
    const matched = links.filter(matchesFilter)
    const use = matched.length > 0 || filters.academicYearId || filters.gradeId || filters.sectionId ? matched : links
    return {
      parent,
      portalUsername: portalMap.get(parent.id) ?? null,
      matchedLinks: use.map((l) => ({
        studentName: l.studentName,
        admissionNumber: l.admissionNumber,
        classLabel: [l.gradeName, l.sectionName].filter(Boolean).join("-"),
        relationshipType: l.relationshipType,
        isPrimary: l.isPrimary,
        isEmergencyContact: l.isEmergencyContact,
      })),
    }
  })
}

export async function exportParents(
  school: ResolvedSchool,
  adminId: string,
  filters: z.infer<typeof parentExportFiltersSchema>,
  columns: string[],
  format: "csv" | "xlsx",
  canSeePortal: boolean,
  meta: Meta,
) {
  const fields = filterExportColumns(PARENT_EXPORT_FIELDS, columns, canSeePortal)
  if (fields.length === 0) {
    throw new Error("NO_COLUMNS")
  }
  const parentIds = await resolveParentExportIds(school.id, filters)
  const rows = await loadParentExportRows(school.id, parentIds, filters)
  const keys = fields.map((f) => f.key)
  const headers = fields.map((f) => f.label)

  const dataRows = rows.map((row) =>
    keys.map((key) => {
      switch (key) {
        case "full_name":
          return row.parent.fullName
        case "parent_number":
          return row.parent.parentNumber ?? ""
        case "phone":
          return row.parent.phone
        case "phone_alt":
          return row.parent.phoneAlt ?? ""
        case "email":
          return row.parent.email ?? ""
        case "occupation":
          return row.parent.occupation ?? ""
        case "relationship":
          return [...new Set(row.matchedLinks.map((l) => l.relationshipType))].join("; ")
        case "linked_student_names":
          return row.matchedLinks.map((l) => l.studentName).join("; ")
        case "linked_student_admission_numbers":
          return row.matchedLinks.map((l) => l.admissionNumber ?? "").join("; ")
        case "linked_student_classes":
          return row.matchedLinks.map((l) => l.classLabel).join("; ")
        case "is_primary":
          return row.matchedLinks.some((l) => l.isPrimary) ? "yes" : "no"
        case "is_emergency_contact":
          return row.matchedLinks.some((l) => l.isEmergencyContact) ? "yes" : "no"
        case "status":
          return row.parent.status
        case "portal_username":
          return row.portalUsername ?? ""
        default:
          return ""
      }
    }),
  )

  await auditExport(school.id, adminId, "school.parents_exported", meta, { count: rows.length, format })

  if (format === "csv") {
    return {
      buffer: csvWithBom([headers, ...dataRows]),
      filename: "parents-export.csv",
      contentType: "text/csv; charset=utf-8",
    }
  }

  const relatedHeaders = ["Parent name", "Student name", "Admission number", "Class", "Relationship"]
  const relatedRows = rows.flatMap((row) =>
    row.matchedLinks.map((link) => [
      row.parent.fullName,
      link.studentName,
      link.admissionNumber ?? "",
      link.classLabel,
      link.relationshipType,
    ]),
  )

  const fullBuffer = await (async () => {
    const ExcelJS = (await import("exceljs")).default
    const wb = new ExcelJS.Workbook()
    const main = wb.addWorksheet("Parents")
    main.addRow(headers)
    dataRows.forEach((r) => main.addRow(r))
    if (relatedRows.length > 0) {
      const rel = wb.addWorksheet("Related students")
      rel.addRow(relatedHeaders)
      relatedRows.forEach((r) => rel.addRow(r))
    }
    const out = await wb.xlsx.writeBuffer()
    return Buffer.from(out)
  })()

  return {
    buffer: fullBuffer,
    filename: "parents-export.xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  }
}

async function auditExport(
  schoolId: string,
  adminId: string,
  action: string,
  meta: Meta,
  afterData: Record<string, unknown>,
) {
  await insertSchoolAudit(getDb(), {
    schoolId,
    actorAdminId: adminId,
    action,
    entityType: "export",
    entityId: schoolId,
    afterData,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
}

export {
  STUDENT_EXPORT_FIELDS,
  TEACHER_EXPORT_FIELDS,
  PARENT_EXPORT_FIELDS,
  DEFAULT_STUDENT_EXPORT_KEYS,
  DEFAULT_TEACHER_EXPORT_KEYS,
  DEFAULT_PARENT_EXPORT_KEYS,
} from "./fields"