import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  grades,
  guardianRelationships,
  parentProfiles,
  schoolDepartments,
  sections,
  staffProfiles,
  studentEnrollments,
  students,
} from "../../../db/schema"
import { addDays, dayOfWeek, todayInSchoolTimezone } from "../../../lib/school-dates"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assetUrl } from "../../../storage/asset-url"
import { ApiError } from "../../platform/errors"
import { getActiveAcademicYear } from "../academic-years/academic-years.service"
import * as calendar from "../calendar/calendar.service"
import type { PortalRole } from "../portal-auth/token"

export type PortalFeaturesUser = {
  role: PortalRole
  entityId: string
  loginUsername: string
  displayName: string
  subtitle: string
  selectedStudent?: { studentId: string; displayName: string; classLabel: string | null; sectionLabel: string | null } | null
  linkedChildren?: Array<{ studentId: string; displayName: string; classLabel: string | null; sectionLabel: string | null }>
}
import * as parentChildren from "../portal-auth/parent-children"
import * as timetable from "../timetable/timetable.operations"

type PortalSessionSlice = { selectedStudentId: string | null }

function weekRange(anchor: string): { from: string; to: string } {
  const dow = dayOfWeek(anchor)
  const mondayOffset = dow === 0 ? -6 : 1 - dow
  const from = addDays(anchor, mondayOffset)
  return { from, to: addDays(from, 6) }
}

async function activeYearOrThrow(schoolId: string) {
  const year = await getActiveAcademicYear(schoolId)
  if (!year) {
    throw new ApiError(404, "NO_ACTIVE_YEAR", "No active academic year is set for this school.")
  }
  return year
}

export async function studentPlacement(schoolId: string, studentId: string) {
  const year = await activeYearOrThrow(schoolId)
  const db = getDb()
  const [row] = await db
    .select({
      enrollmentId: studentEnrollments.id,
      studentId: students.id,
      displayName: students.displayName,
      studentNumber: students.studentNumber,
      admissionNumber: students.admissionNumber,
      dateOfBirth: students.dateOfBirth,
      gender: students.gender,
      photoObjectKey: students.photoObjectKey,
      rollNumber: studentEnrollments.rollNumber,
      gradeName: grades.name,
      sectionName: sections.name,
      sectionId: sections.id,
      gradeId: grades.id,
    })
    .from(students)
    .leftJoin(
      studentEnrollments,
      and(
        eq(studentEnrollments.studentId, students.id),
        eq(studentEnrollments.academicYearId, year.id),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .leftJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .leftJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(students.schoolId, schoolId), eq(students.id, studentId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Student profile was not found.")
  }
  return {
    academicYear: { id: year.id, name: year.name },
    enrollmentId: row.enrollmentId,
    studentId: row.studentId,
    displayName: row.displayName,
    studentNumber: row.studentNumber,
    admissionNumber: row.admissionNumber,
    dateOfBirth: row.dateOfBirth,
    gender: row.gender,
    photoUrl: await assetUrl(row.photoObjectKey),
    rollNumber: row.rollNumber,
    classLabel: row.gradeName,
    sectionLabel: row.sectionName,
    sectionId: row.sectionId,
    gradeId: row.gradeId,
  }
}

export function contextStudentId(user: PortalFeaturesUser, session: PortalSessionSlice): string {
  if (user.role === "student") {
    return user.entityId
  }
  if (user.role === "parent") {
    const linked = (user.linkedChildren ?? []) as parentChildren.LinkedChild[]
    const studentId =
      session.selectedStudentId ?? user.selectedStudent?.studentId ?? parentChildren.pickDefaultChild(linked)
    if (!studentId) {
      throw new ApiError(400, "NO_CHILD_SELECTED", "Choose a child to continue.")
    }
    return studentId
  }
  throw new ApiError(400, "VALIDATION_ERROR", "This view is not available for your role.")
}

export async function portalCalendarMonth(school: ResolvedSchool, year: number, month: number) {
  return calendar.listCalendarMonth(school, year, month)
}

export async function portalTimetableWeek(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  fromInput?: string,
) {
  const year = await activeYearOrThrow(school.id)
  const anchor = fromInput?.trim() || todayInSchoolTimezone()
  const range = weekRange(anchor)

  if (user.role === "teacher") {
    return {
      view: "teacher" as const,
      ...(await timetable.effectiveTimetable(school, {
        academicYearId: year.id,
        from: range.from,
        to: range.to,
        teacherId: user.entityId,
      })),
    }
  }

  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  if (!placement.sectionId) {
    throw new ApiError(404, "NO_CLASS", "This student is not enrolled in a class for the active year.")
  }

  return {
    view: user.role === "parent" ? ("parent" as const) : ("student" as const),
    contextLabel:
      user.role === "parent"
        ? `${placement.displayName}${placement.classLabel ? ` · ${placement.classLabel} ${placement.sectionLabel ?? ""}`.trim() : ""}`
        : null,
    ...(await timetable.effectiveTimetable(school, {
      academicYearId: year.id,
      from: range.from,
      to: range.to,
      sectionId: placement.sectionId,
    })),
  }
}

export async function portalProfile(school: ResolvedSchool, user: PortalFeaturesUser, session: PortalSessionSlice) {
  if (user.role === "teacher") {
    const db = getDb()
    const [row] = await db
      .select({
        displayName: staffProfiles.displayName,
        staffNumber: staffProfiles.staffNumber,
        designation: staffProfiles.designation,
        workEmail: staffProfiles.workEmail,
        workPhone: staffProfiles.workPhone,
        qualification: staffProfiles.qualification,
        specialization: staffProfiles.specialization,
        photoObjectKey: staffProfiles.photoObjectKey,
        departmentName: schoolDepartments.name,
      })
      .from(staffProfiles)
      .leftJoin(schoolDepartments, eq(schoolDepartments.id, staffProfiles.departmentId))
      .where(and(eq(staffProfiles.schoolId, school.id), eq(staffProfiles.id, user.entityId)))
      .limit(1)
    if (!row) {
      throw new ApiError(404, "NOT_FOUND", "Profile was not found.")
    }
    return {
      role: "teacher" as const,
      displayName: row.displayName,
      loginUsername: user.loginUsername,
      staffNumber: row.staffNumber,
      designation: row.designation,
      departmentName: row.departmentName,
      workEmail: row.workEmail,
      workPhone: row.workPhone,
      qualification: row.qualification,
      specialization: row.specialization,
      photoUrl: await assetUrl(row.photoObjectKey),
    }
  }

  if (user.role === "student") {
    const placement = await studentPlacement(school.id, user.entityId)
    return {
      role: "student" as const,
      displayName: placement.displayName,
      loginUsername: user.loginUsername,
      studentNumber: placement.studentNumber,
      admissionNumber: placement.admissionNumber,
      rollNumber: placement.rollNumber,
      classLabel: placement.classLabel,
      sectionLabel: placement.sectionLabel,
      dateOfBirth: placement.dateOfBirth,
      gender: placement.gender,
      photoUrl: placement.photoUrl,
      academicYearName: placement.academicYear.name,
    }
  }

  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  return {
    role: "parent" as const,
    parentDisplayName: user.displayName,
    loginUsername: user.loginUsername,
    child: {
      studentId: placement.studentId,
      displayName: placement.displayName,
      studentNumber: placement.studentNumber,
      admissionNumber: placement.admissionNumber,
      rollNumber: placement.rollNumber,
      classLabel: placement.classLabel,
      sectionLabel: placement.sectionLabel,
      dateOfBirth: placement.dateOfBirth,
      gender: placement.gender,
      photoUrl: placement.photoUrl,
      academicYearName: placement.academicYear.name,
    },
  }
}

const GUARDIAN_LABELS: Record<string, string> = {
  father: "Father",
  mother: "Mother",
  guardian: "Guardian",
  grandparent: "Grandparent",
  other: "Guardian",
}

const GUARDIAN_ORDER = ["father", "mother", "guardian", "grandparent", "other"] as const

async function studentGuardianSummary(schoolId: string, studentId: string) {
  const rows = await getDb()
    .select({
      relationshipType: guardianRelationships.relationshipType,
      fullName: parentProfiles.fullName,
    })
    .from(guardianRelationships)
    .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
    .where(
      and(
        eq(guardianRelationships.schoolId, schoolId),
        eq(guardianRelationships.studentId, studentId),
        eq(guardianRelationships.status, "active"),
      ),
    )

  const byType = new Map<string, string>()
  for (const row of rows) {
    if (!byType.has(row.relationshipType)) {
      byType.set(row.relationshipType, row.fullName)
    }
  }

  return GUARDIAN_ORDER.flatMap((type) => {
    const name = byType.get(type)
    if (!name) {
      return []
    }
    return [{ label: GUARDIAN_LABELS[type] ?? "Guardian", name }]
  })
}

export async function buildDashboardProfileCard(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
) {
  const profile = await portalProfile(school, user, session)

  if (profile.role === "teacher") {
    return {
      role: "teacher" as const,
      displayName: profile.displayName,
      photoUrl: profile.photoUrl,
      staffNumber: profile.staffNumber,
      designation: profile.designation,
      departmentName: profile.departmentName,
      workEmail: profile.workEmail,
      workPhone: profile.workPhone,
    }
  }

  if (profile.role === "student") {
    const guardians = await studentGuardianSummary(school.id, user.entityId)
    return {
      role: "student" as const,
      displayName: profile.displayName,
      photoUrl: profile.photoUrl,
      studentNumber: profile.studentNumber,
      admissionNumber: profile.admissionNumber,
      rollNumber: profile.rollNumber,
      classLabel: profile.classLabel,
      sectionLabel: profile.sectionLabel,
      academicYearName: profile.academicYearName,
      loginUsername: profile.loginUsername,
      guardians,
    }
  }

  return {
    role: "parent" as const,
    parentDisplayName: profile.parentDisplayName,
    loginUsername: profile.loginUsername,
    child: {
      displayName: profile.child.displayName,
      photoUrl: profile.child.photoUrl,
      studentNumber: profile.child.studentNumber,
      admissionNumber: profile.child.admissionNumber,
      rollNumber: profile.child.rollNumber,
      classLabel: profile.child.classLabel,
      sectionLabel: profile.child.sectionLabel,
      academicYearName: profile.child.academicYearName,
    },
  }
}

export async function portalDashboard(school: ResolvedSchool, user: PortalFeaturesUser, session: PortalSessionSlice) {
  const today = todayInSchoolTimezone()
  const month = Number(today.slice(5, 7))
  const year = Number(today.slice(0, 4))
  const monthData = await calendar.listCalendarMonth(school, year, month)
  const todayEntries = monthData.entries.filter((entry) => entry.startDate <= today && entry.endDate >= today)

  let todayClasses = 0
  let weekLabel: string | null = null
  try {
    const week = await portalTimetableWeek(school, user, session, today)
    weekLabel = `${week.from} – ${week.to}`
    const todayDay = week.days.find((day) => day.date === today)
    if (todayDay && !todayDay.holiday) {
      todayClasses = todayDay.slots.reduce(
        (count, slot) => count + slot.cards.filter((card) => !card.suspended).length,
        0,
      )
    }
  } catch {
    // Timetable may be unavailable before academic setup completes.
  }

  const upcoming = monthData.entries
    .filter((entry) => entry.startDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 5)

  const profileCard = await buildDashboardProfileCard(school, user, session)

  return {
    today,
    greetingName: user.role === "parent" ? user.displayName : user.displayName,
    contextSubtitle: user.subtitle,
    selectedChild: user.selectedStudent ?? null,
    profileCard,
    todayHoliday: todayEntries.find((entry) => entry.kind === "holiday") ?? null,
    todayEvents: todayEntries.filter((entry) => entry.kind === "event"),
    todayClassCount: todayClasses,
    weekRange: weekLabel,
    upcomingCalendar: upcoming,
  }
}