import { and, asc, eq } from "drizzle-orm"

import type { Database } from "../../../db"
import {
  academicYears,
  grades,
  guardianRelationships,
  sections,
  studentEnrollments,
  students,
} from "../../../db/schema"
import { assetUrl } from "../../../storage/asset-url"
import { ApiError } from "../../platform/errors"

export type LinkedChild = {
  studentId: string
  displayName: string
  classLabel: string | null
  sectionLabel: string | null
  isPrimary: boolean
  photoUrl: string | null
}

export async function listLinkedChildren(
  db: Database,
  schoolId: string,
  parentProfileId: string,
): Promise<LinkedChild[]> {
  const [activeYear] = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.status, "active")))
    .limit(1)

  const links = await db
    .select({
      studentId: guardianRelationships.studentId,
      isPrimary: guardianRelationships.isPrimary,
      displayName: students.displayName,
      photoObjectKey: students.photoObjectKey,
    })
    .from(guardianRelationships)
    .innerJoin(students, eq(students.id, guardianRelationships.studentId))
    .where(
      and(
        eq(guardianRelationships.schoolId, schoolId),
        eq(guardianRelationships.parentProfileId, parentProfileId),
        eq(guardianRelationships.status, "active"),
      ),
    )
    .orderBy(asc(students.displayName))

  const children: LinkedChild[] = []
  for (const link of links) {
    let classLabel: string | null = null
    let sectionLabel: string | null = null
    if (activeYear) {
      const [placement] = await db
        .select({
          gradeName: grades.name,
          sectionName: sections.name,
        })
        .from(studentEnrollments)
        .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
        .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
        .where(
          and(
            eq(studentEnrollments.schoolId, schoolId),
            eq(studentEnrollments.studentId, link.studentId),
            eq(studentEnrollments.academicYearId, activeYear.id),
            eq(studentEnrollments.status, "active"),
          ),
        )
        .limit(1)
      if (placement) {
        classLabel = placement.gradeName
        sectionLabel = placement.sectionName
      }
    }
    children.push({
      studentId: link.studentId,
      displayName: link.displayName,
      classLabel,
      sectionLabel,
      isPrimary: link.isPrimary,
      photoUrl: await assetUrl(link.photoObjectKey),
    })
  }
  return children
}

export async function assertParentChildLink(
  db: Database,
  schoolId: string,
  parentProfileId: string,
  studentId: string,
): Promise<void> {
  const [row] = await db
    .select({ studentId: guardianRelationships.studentId })
    .from(guardianRelationships)
    .where(
      and(
        eq(guardianRelationships.schoolId, schoolId),
        eq(guardianRelationships.parentProfileId, parentProfileId),
        eq(guardianRelationships.studentId, studentId),
        eq(guardianRelationships.status, "active"),
      ),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(403, "FORBIDDEN", "That student is not linked to your account.")
  }
}

export function pickDefaultChild(children: LinkedChild[]): string | null {
  if (children.length === 0) {
    return null
  }
  const primary = children.find((child) => child.isPrimary)
  return (primary ?? children[0])!.studentId
}