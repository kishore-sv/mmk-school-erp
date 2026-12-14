import { and, desc, eq, sql } from "drizzle-orm"

import { getDb, type Database, type DbExecutor } from "../../../db"
import {
  academicYears,
  chatConversationParticipants,
  chatConversations,
  classTeacherAssignments,
  grades,
  guardianRelationships,
  parentAccounts,
  parentProfiles,
  schools,
  sections,
  staffAccounts,
  staffProfiles,
  studentEnrollments,
  students,
} from "../../../db/schema"
import { ApiError } from "../../platform/errors"
import { log } from "../../../utils/logger"

export type SectionScope = {
  schoolId: string
  tenantId: string
  academicYearId: string
  gradeId: string
  sectionId: string
}

export async function resolveClassTeacherAccountIds(
  db: Database,
  schoolId: string,
  academicYearId: string,
  sectionId: string,
): Promise<string[]> {
  const rows = await db
    .select({
      staffAccountId: staffAccounts.id,
      assignmentCreatedAt: classTeacherAssignments.createdAt,
    })
    .from(classTeacherAssignments)
    .innerJoin(staffProfiles, eq(staffProfiles.id, classTeacherAssignments.staffId))
    .innerJoin(staffAccounts, and(eq(staffAccounts.staffId, staffProfiles.id), eq(staffAccounts.status, "active")))
    .where(
      and(
        eq(classTeacherAssignments.schoolId, schoolId),
        eq(classTeacherAssignments.academicYearId, academicYearId),
        eq(classTeacherAssignments.sectionId, sectionId),
        eq(classTeacherAssignments.status, "active"),
      ),
    )
    .orderBy(desc(classTeacherAssignments.createdAt))
  if (rows.length > 1) {
    log("warn", "multiple active class teachers for section; using most recent assignment", {
      schoolId,
      sectionId,
      academicYearId,
      count: rows.length,
    })
  }
  return rows.length > 0 ? [rows[0]!.staffAccountId] : []
}

async function buildGroupTitle(
  db: Database,
  scope: SectionScope,
): Promise<string> {
  const [year] = await db
    .select({ name: academicYears.name })
    .from(academicYears)
    .where(eq(academicYears.id, scope.academicYearId))
    .limit(1)
  const [grade] = await db.select({ name: grades.name }).from(grades).where(eq(grades.id, scope.gradeId)).limit(1)
  const [section] = await db
    .select({ name: sections.name })
    .from(sections)
    .where(eq(sections.id, scope.sectionId))
    .limit(1)
  const yearLabel = year?.name ?? "Academic year"
  const gradeLabel = grade?.name ?? "Class"
  const sectionLabel = section?.name ?? "Section"
  return `${yearLabel} - ${gradeLabel} - ${sectionLabel}`
}

async function upsertParticipant(
  db: DbExecutor,
  input: {
    schoolId: string
    conversationId: string
    recipientKind: "portal_teacher" | "portal_parent"
    recipientId: string
    participantRole: "member" | "admin" | "read_only"
    clearAdminExclusion?: boolean
  },
) {
  const now = new Date()
  const conflictSet: {
    participantRole: "member" | "admin" | "read_only"
    membershipStatus: "active"
    leftAt: null
    joinedAt: Date
    adminExcludedAt?: null
  } = {
    participantRole: input.participantRole,
    membershipStatus: "active",
    leftAt: null,
    joinedAt: now,
  }
  if (input.clearAdminExclusion) {
    conflictSet.adminExcludedAt = null
  }
  await db
    .insert(chatConversationParticipants)
    .values({
      schoolId: input.schoolId,
      conversationId: input.conversationId,
      recipientKind: input.recipientKind,
      recipientId: input.recipientId,
      participantRole: input.participantRole,
      membershipStatus: "active",
      joinedAt: now,
      leftAt: null,
      adminExcludedAt: null,
    })
    .onConflictDoUpdate({
      target: [
        chatConversationParticipants.conversationId,
        chatConversationParticipants.recipientKind,
        chatConversationParticipants.recipientId,
      ],
      set: conflictSet,
    })
}

export async function revokeParentParticipantByAdmin(
  db: DbExecutor,
  conversationId: string,
  parentAccountId: string,
) {
  const now = new Date()
  await db
    .update(chatConversationParticipants)
    .set({ membershipStatus: "revoked", leftAt: now, adminExcludedAt: now })
    .where(
      and(
        eq(chatConversationParticipants.conversationId, conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_parent"),
        eq(chatConversationParticipants.recipientId, parentAccountId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )
}

export async function addParentParticipantByAdmin(
  db: DbExecutor,
  input: {
    schoolId: string
    conversationId: string
    parentAccountId: string
  },
) {
  await upsertParticipant(db, {
    schoolId: input.schoolId,
    conversationId: input.conversationId,
    recipientKind: "portal_parent",
    recipientId: input.parentAccountId,
    participantRole: "read_only",
    clearAdminExclusion: true,
  })
}

async function revokeParticipant(
  db: Database,
  conversationId: string,
  recipientKind: "portal_teacher" | "portal_parent",
  recipientId: string,
) {
  await db
    .update(chatConversationParticipants)
    .set({ membershipStatus: "revoked", leftAt: new Date() })
    .where(
      and(
        eq(chatConversationParticipants.conversationId, conversationId),
        eq(chatConversationParticipants.recipientKind, recipientKind),
        eq(chatConversationParticipants.recipientId, recipientId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )
}

export async function reconcileSectionParentGroup(
  scope: SectionScope,
  executor?: Database,
): Promise<string | null> {
  const db = executor ?? getDb()
  const title = await buildGroupTitle(db, scope)
  const yearRow = await db
    .select({ status: academicYears.status })
    .from(academicYears)
    .where(and(eq(academicYears.id, scope.academicYearId), eq(academicYears.schoolId, scope.schoolId)))
    .limit(1)
  const messagingEnabled = yearRow[0]?.status === "active" || yearRow[0]?.status === "upcoming"

  const [existing] = await db
    .select({ id: chatConversations.id })
    .from(chatConversations)
    .where(
      and(
        eq(chatConversations.schoolId, scope.schoolId),
        eq(chatConversations.conversationType, "CLASS_GROUP"),
        eq(chatConversations.academicYearId, scope.academicYearId),
        eq(chatConversations.gradeId, scope.gradeId),
        eq(chatConversations.sectionId, scope.sectionId),
      ),
    )
    .limit(1)

  let conversationId = existing?.id
  if (!conversationId) {
    const [created] = await db
      .insert(chatConversations)
      .values({
        schoolId: scope.schoolId,
        tenantId: scope.tenantId,
        title,
        conversationType: "CLASS_GROUP",
        academicYearId: scope.academicYearId,
        gradeId: scope.gradeId,
        sectionId: scope.sectionId,
        status: yearRow[0]?.status === "completed" || yearRow[0]?.status === "archived" ? "archived" : "active",
        messagingEnabled,
      })
      .onConflictDoNothing()
      .returning({ id: chatConversations.id })
    if (created) {
      conversationId = created.id
    } else {
      const [row] = await db
        .select({ id: chatConversations.id })
        .from(chatConversations)
        .where(
          and(
            eq(chatConversations.schoolId, scope.schoolId),
            eq(chatConversations.conversationType, "CLASS_GROUP"),
            eq(chatConversations.academicYearId, scope.academicYearId),
            eq(chatConversations.gradeId, scope.gradeId),
            eq(chatConversations.sectionId, scope.sectionId),
          ),
        )
        .limit(1)
      conversationId = row?.id
    }
  } else {
    await db
      .update(chatConversations)
      .set({ title, messagingEnabled })
      .where(eq(chatConversations.id, conversationId))
  }

  if (!conversationId) {
    return null
  }

  const teacherAccountIds = await resolveClassTeacherAccountIds(
    db,
    scope.schoolId,
    scope.academicYearId,
    scope.sectionId,
  )

  const activeTeachers = await db
    .select({
      recipientId: chatConversationParticipants.recipientId,
    })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_teacher"),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )

  for (const row of activeTeachers) {
    if (!teacherAccountIds.includes(row.recipientId)) {
      await revokeParticipant(db, conversationId, "portal_teacher", row.recipientId)
    }
  }
  for (const teacherId of teacherAccountIds) {
    await upsertParticipant(db, {
      schoolId: scope.schoolId,
      conversationId,
      recipientKind: "portal_teacher",
      recipientId: teacherId,
      participantRole: "admin",
    })
  }

  const parentRows = await db
    .selectDistinct({ parentAccountId: parentAccounts.id })
    .from(studentEnrollments)
    .innerJoin(guardianRelationships, eq(guardianRelationships.studentId, studentEnrollments.studentId))
    .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
    .innerJoin(
      parentAccounts,
      and(eq(parentAccounts.parentProfileId, parentProfiles.id), eq(parentAccounts.status, "active")),
    )
    .where(
      and(
        eq(studentEnrollments.schoolId, scope.schoolId),
        eq(studentEnrollments.academicYearId, scope.academicYearId),
        eq(studentEnrollments.sectionId, scope.sectionId),
        eq(studentEnrollments.status, "active"),
        eq(guardianRelationships.schoolId, scope.schoolId),
        eq(guardianRelationships.status, "active"),
      ),
    )

  const allowedParentIds = new Set(parentRows.map((r) => r.parentAccountId))
  const activeParents = await db
    .select({ recipientId: chatConversationParticipants.recipientId })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_parent"),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )
  for (const row of activeParents) {
    if (!allowedParentIds.has(row.recipientId)) {
      await revokeParticipant(db, conversationId, "portal_parent", row.recipientId)
    }
  }
  const excludedRows = await db
    .select({ recipientId: chatConversationParticipants.recipientId })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_parent"),
        sql`${chatConversationParticipants.adminExcludedAt} is not null`,
      ),
    )
  const adminExcludedParentIds = new Set(excludedRows.map((r) => r.recipientId))

  for (const parentId of allowedParentIds) {
    if (adminExcludedParentIds.has(parentId)) {
      continue
    }
    await upsertParticipant(db, {
      schoolId: scope.schoolId,
      conversationId,
      recipientKind: "portal_parent",
      recipientId: parentId,
      participantRole: "read_only",
    })
  }

  return conversationId
}

export async function ensurePrivateConversation(input: {
  schoolId: string
  tenantId: string
  studentId: string
  parentAccountId: string
  executor?: Database
}): Promise<string | null> {
  const db = input.executor ?? getDb()

  const [guardian] = await db
    .select({ id: guardianRelationships.id })
    .from(guardianRelationships)
    .innerJoin(parentAccounts, eq(parentAccounts.parentProfileId, guardianRelationships.parentProfileId))
    .where(
      and(
        eq(guardianRelationships.schoolId, input.schoolId),
        eq(guardianRelationships.studentId, input.studentId),
        eq(parentAccounts.id, input.parentAccountId),
        eq(guardianRelationships.status, "active"),
        eq(parentAccounts.status, "active"),
      ),
    )
    .limit(1)
  if (!guardian) {
    return null
  }

  const [activeYear] = await db
    .select({ id: academicYears.id, status: academicYears.status })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, input.schoolId), eq(academicYears.status, "active")))
    .limit(1)
  if (!activeYear) {
    return null
  }

  const [enrollment] = await db
    .select({
      academicYearId: studentEnrollments.academicYearId,
      gradeId: studentEnrollments.gradeId,
      sectionId: studentEnrollments.sectionId,
    })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, input.schoolId),
        eq(studentEnrollments.studentId, input.studentId),
        eq(studentEnrollments.academicYearId, activeYear.id),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .limit(1)
  if (!enrollment) {
    return null
  }

  const teacherAccountIds = await resolveClassTeacherAccountIds(
    db,
    input.schoolId,
    enrollment.academicYearId,
    enrollment.sectionId,
  )
  if (teacherAccountIds.length === 0) {
    return null
  }
  const teacherAccountId = teacherAccountIds[0]!

  const [student] = await db
    .select({ displayName: students.displayName })
    .from(students)
    .where(and(eq(students.id, input.studentId), eq(students.schoolId, input.schoolId)))
    .limit(1)
  const [parent] = await db
    .select({ fullName: parentProfiles.fullName })
    .from(parentAccounts)
    .innerJoin(parentProfiles, eq(parentProfiles.id, parentAccounts.parentProfileId))
    .where(eq(parentAccounts.id, input.parentAccountId))
    .limit(1)
  const title = `${parent?.fullName ?? "Parent"} · ${student?.displayName ?? "Student"}`

  const messagingEnabled = activeYear.status === "active" || activeYear.status === "upcoming"

  const [existing] = await db
    .select({ id: chatConversations.id })
    .from(chatConversations)
    .where(
      and(
        eq(chatConversations.schoolId, input.schoolId),
        eq(chatConversations.conversationType, "PRIVATE"),
        eq(chatConversations.studentId, input.studentId),
        eq(chatConversations.parentAccountId, input.parentAccountId),
      ),
    )
    .limit(1)

  let conversationId = existing?.id
  if (!conversationId) {
    const [created] = await db
      .insert(chatConversations)
      .values({
        schoolId: input.schoolId,
        tenantId: input.tenantId,
        title,
        conversationType: "PRIVATE",
        studentId: input.studentId,
        parentAccountId: input.parentAccountId,
        academicYearId: enrollment.academicYearId,
        gradeId: enrollment.gradeId,
        sectionId: enrollment.sectionId,
        status: "active",
        messagingEnabled,
      })
      .onConflictDoNothing()
      .returning({ id: chatConversations.id })
    conversationId = created?.id
    if (!conversationId) {
      const [row] = await db
        .select({ id: chatConversations.id })
        .from(chatConversations)
        .where(
          and(
            eq(chatConversations.schoolId, input.schoolId),
            eq(chatConversations.conversationType, "PRIVATE"),
            eq(chatConversations.studentId, input.studentId),
            eq(chatConversations.parentAccountId, input.parentAccountId),
          ),
        )
        .limit(1)
      conversationId = row?.id
    }
  } else {
    await db
      .update(chatConversations)
      .set({
        title,
        academicYearId: enrollment.academicYearId,
        gradeId: enrollment.gradeId,
        sectionId: enrollment.sectionId,
        messagingEnabled,
      })
      .where(eq(chatConversations.id, conversationId))
  }

  if (!conversationId) {
    return null
  }

  await upsertParticipant(db, {
    schoolId: input.schoolId,
    conversationId,
    recipientKind: "portal_parent",
    recipientId: input.parentAccountId,
    participantRole: "member",
  })
  await upsertParticipant(db, {
    schoolId: input.schoolId,
    conversationId,
    recipientKind: "portal_teacher",
    recipientId: teacherAccountId,
    participantRole: "member",
  })

  const activeTeachers = await db
    .select({ recipientId: chatConversationParticipants.recipientId })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_teacher"),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )
  for (const row of activeTeachers) {
    if (row.recipientId !== teacherAccountId) {
      await revokeParticipant(db, conversationId, "portal_teacher", row.recipientId)
    }
  }

  return conversationId
}

export async function reconcileStudentChatMembership(input: {
  schoolId: string
  tenantId: string
  studentId: string
  executor?: Database
}): Promise<void> {
  const db = input.executor ?? getDb()
  const [activeYear] = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, input.schoolId), eq(academicYears.status, "active")))
    .limit(1)
  if (!activeYear) {
    return
  }

  const [enrollment] = await db
    .select({
      academicYearId: studentEnrollments.academicYearId,
      gradeId: studentEnrollments.gradeId,
      sectionId: studentEnrollments.sectionId,
    })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, input.schoolId),
        eq(studentEnrollments.studentId, input.studentId),
        eq(studentEnrollments.academicYearId, activeYear.id),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .limit(1)
  if (!enrollment) {
    return
  }

  await reconcileSectionParentGroup(
    {
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      academicYearId: enrollment.academicYearId,
      gradeId: enrollment.gradeId,
      sectionId: enrollment.sectionId,
    },
    db,
  )

  const parents = await db
    .select({ parentAccountId: parentAccounts.id })
    .from(guardianRelationships)
    .innerJoin(parentAccounts, eq(parentAccounts.parentProfileId, guardianRelationships.parentProfileId))
    .where(
      and(
        eq(guardianRelationships.schoolId, input.schoolId),
        eq(guardianRelationships.studentId, input.studentId),
        eq(guardianRelationships.status, "active"),
        eq(parentAccounts.status, "active"),
      ),
    )
  for (const parent of parents) {
    await ensurePrivateConversation({
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      studentId: input.studentId,
      parentAccountId: parent.parentAccountId,
      executor: db,
    })
  }
}

export async function reconcileParentGuardianLinks(input: {
  schoolId: string
  tenantId: string
  parentProfileId: string
  executor?: Database
}): Promise<void> {
  const db = input.executor ?? getDb()
  const [account] = await db
    .select({ id: parentAccounts.id })
    .from(parentAccounts)
    .where(
      and(
        eq(parentAccounts.schoolId, input.schoolId),
        eq(parentAccounts.parentProfileId, input.parentProfileId),
        eq(parentAccounts.status, "active"),
      ),
    )
    .limit(1)
  if (!account) {
    return
  }

  const links = await db
    .select({ studentId: guardianRelationships.studentId })
    .from(guardianRelationships)
    .where(
      and(
        eq(guardianRelationships.schoolId, input.schoolId),
        eq(guardianRelationships.parentProfileId, input.parentProfileId),
        eq(guardianRelationships.status, "active"),
      ),
    )
  for (const link of links) {
    await reconcileStudentChatMembership({
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      studentId: link.studentId,
      executor: db,
    })
  }
}

export async function reconcileClassTeacherAssignment(input: {
  schoolId: string
  tenantId: string
  academicYearId: string
  gradeId: string
  sectionId: string
  executor?: Database
}): Promise<void> {
  await reconcileSectionParentGroup(
    {
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      academicYearId: input.academicYearId,
      gradeId: input.gradeId,
      sectionId: input.sectionId,
    },
    input.executor,
  )

  const db = input.executor ?? getDb()
  const enrollments = await db
    .select({ studentId: studentEnrollments.studentId })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, input.schoolId),
        eq(studentEnrollments.academicYearId, input.academicYearId),
        eq(studentEnrollments.sectionId, input.sectionId),
        eq(studentEnrollments.status, "active"),
      ),
    )
  for (const row of enrollments) {
    await reconcileStudentChatMembership({
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      studentId: row.studentId,
      executor: db,
    })
  }
}

export async function provisionPortalUserConversations(input: {
  schoolId: string
  tenantId: string
  kind: "portal_teacher" | "portal_parent"
  accountId: string
  staffId?: string | null
  parentProfileId?: string | null
}): Promise<void> {
  const db = getDb()
  if (input.kind === "portal_parent" && input.parentProfileId) {
    await reconcileParentGuardianLinks({
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      parentProfileId: input.parentProfileId,
    })
    return
  }
  if (input.kind === "portal_teacher" && input.staffId) {
    const assignments = await db
      .select({
        academicYearId: classTeacherAssignments.academicYearId,
        gradeId: classTeacherAssignments.gradeId,
        sectionId: classTeacherAssignments.sectionId,
      })
      .from(classTeacherAssignments)
      .where(
        and(
          eq(classTeacherAssignments.schoolId, input.schoolId),
          eq(classTeacherAssignments.staffId, input.staffId),
          eq(classTeacherAssignments.status, "active"),
        ),
      )
    for (const assignment of assignments) {
      await reconcileClassTeacherAssignment({
        schoolId: input.schoolId,
        tenantId: input.tenantId,
        academicYearId: assignment.academicYearId,
        gradeId: assignment.gradeId,
        sectionId: assignment.sectionId,
      })
    }
  }
}

export async function assertTeacherMayOpenPrivate(input: {
  schoolId: string
  tenantId: string
  teacherAccountId: string
  studentId: string
  parentAccountId: string
}): Promise<string> {
  const conversationId = await ensurePrivateConversation({
    schoolId: input.schoolId,
    tenantId: input.tenantId,
    studentId: input.studentId,
    parentAccountId: input.parentAccountId,
  })
  if (!conversationId) {
    throw new ApiError(403, "FORBIDDEN", "This parent–student conversation is not available for your class.")
  }
  const db = getDb()
  const [participant] = await db
    .select({ id: chatConversationParticipants.id })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_teacher"),
        eq(chatConversationParticipants.recipientId, input.teacherAccountId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )
    .limit(1)
  if (!participant) {
    throw new ApiError(403, "FORBIDDEN", "You are not the class teacher for this student.")
  }
  return conversationId
}

export async function getSchoolTenantId(schoolId: string): Promise<string> {
  const db = getDb()
  const [row] = await db.select({ tenantId: schools.tenantId }).from(schools).where(eq(schools.id, schoolId)).limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "School not found.")
  }
  return row.tenantId
}