import { and, eq, ilike, inArray, or } from "drizzle-orm"

import { getDb, type DbExecutor } from "../../../db"
import {
  academicYears,
  chatConversationParticipants,
  chatConversations,
  grades,
  guardianRelationships,
  parentAccounts,
  parentProfiles,
  sections,
  staffAccounts,
  staffProfiles,
  studentEnrollments,
  students,
} from "../../../db/schema"
import { assetUrl } from "../../../storage/asset-url"
import { RealtimeEvents } from "../../../realtime/protocol"
import { ApiError } from "../../platform/errors"
import type { RecipientKind } from "../recipient"
import { emitChatConversation, emitToRecipient } from "../realtime.emit"
import {
  addParentParticipantByAdmin,
  resolveClassTeacherAccountIds,
  revokeParentParticipantByAdmin,
} from "./chat-provisioning.service"
import { avatarForConversationMeta, parentAvatarsForConversations } from "./conversation-avatar"

export type ClassGroupMemberDto = {
  parentAccountId: string | null
  staffAccountId: string | null
  displayName: string
  role: "group_admin" | "parent"
  participantRole: "admin" | "read_only" | "member"
  studentNames: string[]
  photoUrl: string | null
  avatarSeed: string
}

export type ClassGroupInfoDto = {
  conversationId: string
  title: string | null
  academicYearName: string | null
  gradeName: string | null
  sectionName: string | null
  memberCount: number
  canManageMembers: boolean
  administrators: Array<{ staffAccountId: string; displayName: string; photoUrl: string | null }>
  avatar: Awaited<ReturnType<typeof avatarForConversationMeta>>
  members: ClassGroupMemberDto[]
}

export type EligibleParentForGroupDto = {
  parentAccountId: string
  parentName: string
  studentNames: string[]
  photoUrl: string | null
  avatarSeed: string
}

async function getClassGroupConversation(schoolId: string, conversationId: string) {
  const db = getDb()
  const [conversation] = await db
    .select()
    .from(chatConversations)
    .where(
      and(
        eq(chatConversations.id, conversationId),
        eq(chatConversations.schoolId, schoolId),
        eq(chatConversations.conversationType, "CLASS_GROUP"),
      ),
    )
    .limit(1)
  if (!conversation) {
    throw new ApiError(404, "NOT_FOUND", "Class group not found.")
  }
  if (!conversation.academicYearId || !conversation.sectionId) {
    throw new ApiError(400, "INVALID_STATE", "Class group is missing academic scope.")
  }
  return conversation
}

async function assertActiveParticipant(
  schoolId: string,
  conversationId: string,
  kind: RecipientKind,
  recipientId: string,
) {
  const db = getDb()
  const [row] = await db
    .select({ id: chatConversationParticipants.id })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.schoolId, schoolId),
        eq(chatConversationParticipants.conversationId, conversationId),
        eq(chatConversationParticipants.recipientKind, kind),
        eq(chatConversationParticipants.recipientId, recipientId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this group.")
  }
}

export async function isClassGroupAdministrator(input: {
  schoolId: string
  conversationId: string
  teacherAccountId: string
  staffId: string
}): Promise<boolean> {
  const conversation = await getClassGroupConversation(input.schoolId, input.conversationId)
  const classTeacherIds = await resolveClassTeacherAccountIds(
    getDb(),
    input.schoolId,
    conversation.academicYearId!,
    conversation.sectionId!,
  )
  if (!classTeacherIds.includes(input.teacherAccountId)) {
    return false
  }
  const db = getDb()
  const [participant] = await db
    .select({ participantRole: chatConversationParticipants.participantRole })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, input.conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_teacher"),
        eq(chatConversationParticipants.recipientId, input.teacherAccountId),
        eq(chatConversationParticipants.membershipStatus, "active"),
        eq(chatConversationParticipants.participantRole, "admin"),
      ),
    )
    .limit(1)
  return Boolean(participant)
}

async function assertClassGroupAdministrator(input: {
  schoolId: string
  conversationId: string
  teacherAccountId: string
  staffId: string
}) {
  const allowed = await isClassGroupAdministrator(input)
  if (!allowed) {
    throw new ApiError(403, "FORBIDDEN", "Only the assigned class teacher can manage group members.")
  }
}

async function parentStudentsInGroupScope(
  db: DbExecutor,
  input: { schoolId: string; academicYearId: string; sectionId: string; parentAccountIds: string[] },
): Promise<Map<string, string[]>> {
  if (input.parentAccountIds.length === 0) {
    return new Map()
  }
  const rows = await db
    .select({
      parentAccountId: parentAccounts.id,
      studentName: students.displayName,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .innerJoin(guardianRelationships, eq(guardianRelationships.studentId, students.id))
    .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
    .innerJoin(
      parentAccounts,
      and(eq(parentAccounts.parentProfileId, parentProfiles.id), eq(parentAccounts.status, "active")),
    )
    .where(
      and(
        eq(studentEnrollments.schoolId, input.schoolId),
        eq(studentEnrollments.academicYearId, input.academicYearId),
        eq(studentEnrollments.sectionId, input.sectionId),
        eq(studentEnrollments.status, "active"),
        eq(guardianRelationships.schoolId, input.schoolId),
        eq(guardianRelationships.status, "active"),
        inArray(parentAccounts.id, input.parentAccountIds),
      ),
    )

  const map = new Map<string, string[]>()
  for (const row of rows) {
    const list = map.get(row.parentAccountId) ?? []
    if (!list.includes(row.studentName)) {
      list.push(row.studentName)
    }
    map.set(row.parentAccountId, list)
  }
  return map
}

export async function getClassGroupInfo(input: {
  schoolId: string
  conversationId: string
  viewerKind: RecipientKind
  viewerId: string
  staffId?: string | null
}): Promise<ClassGroupInfoDto> {
  const conversation = await getClassGroupConversation(input.schoolId, input.conversationId)
  await assertActiveParticipant(input.schoolId, input.conversationId, input.viewerKind, input.viewerId)

  const db = getDb()
  const [yearRow] = await db
    .select({ name: academicYears.name })
    .from(academicYears)
    .where(eq(academicYears.id, conversation.academicYearId!))
    .limit(1)
  const [gradeRow] = await db
    .select({ name: grades.name })
    .from(grades)
    .where(eq(grades.id, conversation.gradeId!))
    .limit(1)
  const [sectionRow] = await db
    .select({ name: sections.name })
    .from(sections)
    .where(eq(sections.id, conversation.sectionId!))
    .limit(1)

  const participantRows = await db
    .select({
      recipientKind: chatConversationParticipants.recipientKind,
      recipientId: chatConversationParticipants.recipientId,
      participantRole: chatConversationParticipants.participantRole,
    })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, input.conversationId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )

  const parentAccountIds = participantRows
    .filter((r) => r.recipientKind === "portal_parent")
    .map((r) => r.recipientId)
  const studentNamesByParent = await parentStudentsInGroupScope(db, {
    schoolId: input.schoolId,
    academicYearId: conversation.academicYearId!,
    sectionId: conversation.sectionId!,
    parentAccountIds,
  })

  const parentAvatars = await parentAvatarsForConversations(input.schoolId, parentAccountIds)

  const teacherRows = await db
    .select({
      staffAccountId: staffAccounts.id,
      displayName: staffProfiles.displayName,
      photoObjectKey: staffProfiles.photoObjectKey,
    })
    .from(chatConversationParticipants)
    .innerJoin(staffAccounts, eq(staffAccounts.id, chatConversationParticipants.recipientId))
    .innerJoin(staffProfiles, eq(staffProfiles.id, staffAccounts.staffId))
    .where(
      and(
        eq(chatConversationParticipants.conversationId, input.conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_teacher"),
        eq(chatConversationParticipants.membershipStatus, "active"),
        eq(chatConversationParticipants.participantRole, "admin"),
      ),
    )

  const administrators = await Promise.all(
    teacherRows.map(async (row) => ({
      staffAccountId: row.staffAccountId,
      displayName: row.displayName,
      photoUrl: await assetUrl(row.photoObjectKey),
    })),
  )

  const members: ClassGroupMemberDto[] = []
  for (const row of participantRows) {
    if (row.recipientKind === "portal_teacher") {
      const admin = teacherRows.find((t) => t.staffAccountId === row.recipientId)
      members.push({
        parentAccountId: null,
        staffAccountId: row.recipientId,
        displayName: admin?.displayName ?? "Class teacher",
        role: "group_admin",
        participantRole: row.participantRole,
        studentNames: [],
        photoUrl: admin ? await assetUrl(admin.photoObjectKey) : null,
        avatarSeed: row.recipientId,
      })
      continue
    }
    const avatar = parentAvatars.get(row.recipientId)
    members.push({
      parentAccountId: row.recipientId,
      staffAccountId: null,
      displayName: avatar?.displayName ?? "Parent",
      role: "parent",
      participantRole: row.participantRole,
      studentNames: studentNamesByParent.get(row.recipientId) ?? [],
      photoUrl: avatar?.photoUrl ?? null,
      avatarSeed: avatar?.seed ?? row.recipientId,
    })
  }

  members.sort((a, b) => {
    if (a.role !== b.role) {
      return a.role === "group_admin" ? -1 : 1
    }
    return a.displayName.localeCompare(b.displayName)
  })

  const canManageMembers =
    input.viewerKind === "portal_teacher" &&
    input.staffId != null &&
    (await isClassGroupAdministrator({
      schoolId: input.schoolId,
      conversationId: input.conversationId,
      teacherAccountId: input.viewerId,
      staffId: input.staffId,
    }))

  const avatar = await avatarForConversationMeta(input.schoolId, input.viewerKind, input.conversationId)

  return {
    conversationId: conversation.id,
    title: conversation.title,
    academicYearName: yearRow?.name ?? null,
    gradeName: gradeRow?.name ?? null,
    sectionName: sectionRow?.name ?? null,
    memberCount: members.length,
    canManageMembers,
    administrators,
    avatar: avatar ?? {
      kind: "class_group",
      photoUrl: null,
      seed: conversation.id,
      displayName: conversation.title?.trim() || "Class group",
    },
    members,
  }
}

export async function searchEligibleParentsForClassGroup(input: {
  schoolId: string
  conversationId: string
  teacherAccountId: string
  staffId: string
  query?: string
  limit?: number
}): Promise<EligibleParentForGroupDto[]> {
  const conversation = await getClassGroupConversation(input.schoolId, input.conversationId)
  await assertClassGroupAdministrator({
    schoolId: input.schoolId,
    conversationId: input.conversationId,
    teacherAccountId: input.teacherAccountId,
    staffId: input.staffId,
  })

  const db = getDb()
  const limit = Math.min(input.limit ?? 40, 80)
  const q = input.query?.trim()
  const nameFilter = q
    ? or(ilike(students.displayName, `%${q}%`), ilike(parentProfiles.fullName, `%${q}%`))
    : undefined

  const activeParentIds = await db
    .select({ recipientId: chatConversationParticipants.recipientId })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, input.conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_parent"),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )
  const activeSet = new Set(activeParentIds.map((r) => r.recipientId))

  const rows = await db
    .select({
      parentAccountId: parentAccounts.id,
      parentName: parentProfiles.fullName,
      parentProfileId: parentProfiles.id,
      photoObjectKey: parentProfiles.photoObjectKey,
      studentName: students.displayName,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .innerJoin(guardianRelationships, eq(guardianRelationships.studentId, students.id))
    .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
    .innerJoin(
      parentAccounts,
      and(eq(parentAccounts.parentProfileId, parentProfiles.id), eq(parentAccounts.status, "active")),
    )
    .where(
      and(
        eq(studentEnrollments.schoolId, input.schoolId),
        eq(studentEnrollments.academicYearId, conversation.academicYearId!),
        eq(studentEnrollments.sectionId, conversation.sectionId!),
        eq(studentEnrollments.status, "active"),
        eq(guardianRelationships.schoolId, input.schoolId),
        eq(guardianRelationships.status, "active"),
        nameFilter,
      ),
    )
    .limit(limit * 3)

  const byParent = new Map<string, EligibleParentForGroupDto>()
  for (const row of rows) {
    if (activeSet.has(row.parentAccountId)) {
      continue
    }
    const existing = byParent.get(row.parentAccountId)
    if (!existing) {
      byParent.set(row.parentAccountId, {
        parentAccountId: row.parentAccountId,
        parentName: row.parentName,
        studentNames: [row.studentName],
        photoUrl: null,
        avatarSeed: row.parentProfileId,
      })
    } else if (!existing.studentNames.includes(row.studentName)) {
      existing.studentNames.push(row.studentName)
    }
  }

  const items = [...byParent.values()].slice(0, limit)
  for (const item of items) {
    const row = rows.find((r) => r.parentAccountId === item.parentAccountId)
    item.photoUrl = row?.photoObjectKey ? await assetUrl(row.photoObjectKey) : null
  }

  items.sort((a, b) => a.parentName.localeCompare(b.parentName))
  return items
}

async function validateEligibleParentIds(
  db: DbExecutor,
  input: {
    schoolId: string
    academicYearId: string
    sectionId: string
    parentAccountIds: string[]
  },
): Promise<void> {
  if (input.parentAccountIds.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Select at least one parent to add.")
  }
  const unique = [...new Set(input.parentAccountIds)]
  const eligible = await parentStudentsInGroupScope(db, {
    schoolId: input.schoolId,
    academicYearId: input.academicYearId,
    sectionId: input.sectionId,
    parentAccountIds: unique,
  })
  for (const id of unique) {
    if (!eligible.has(id)) {
      throw new ApiError(403, "FORBIDDEN", "One or more parents are not eligible for this group.")
    }
  }
}

function emitParticipantsUpdate(input: {
  schoolId: string
  tenantId: string
  conversationId: string
  memberCount: number
  recipientIds: Array<{ kind: RecipientKind; recipientId: string }>
}) {
  const payload = { conversationId: input.conversationId, memberCount: input.memberCount }
  emitChatConversation(
    input.schoolId,
    input.conversationId,
    RealtimeEvents.chatParticipantsUpdate,
    payload,
    input.tenantId,
  )
  for (const recipient of input.recipientIds) {
    emitToRecipient({
      kind: recipient.kind,
      recipientId: recipient.recipientId,
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      event: RealtimeEvents.chatParticipantsUpdate,
      payload,
    })
  }
}

export async function addClassGroupMembers(input: {
  schoolId: string
  tenantId: string
  conversationId: string
  teacherAccountId: string
  staffId: string
  parentAccountIds: string[]
}): Promise<ClassGroupInfoDto> {
  const conversation = await getClassGroupConversation(input.schoolId, input.conversationId)
  await assertClassGroupAdministrator({
    schoolId: input.schoolId,
    conversationId: input.conversationId,
    teacherAccountId: input.teacherAccountId,
    staffId: input.staffId,
  })

  const uniqueIds = [...new Set(input.parentAccountIds)]
  const db = getDb()

  await db.transaction(async (tx) => {
    await validateEligibleParentIds(tx, {
      schoolId: input.schoolId,
      academicYearId: conversation.academicYearId!,
      sectionId: conversation.sectionId!,
      parentAccountIds: uniqueIds,
    })

    const activeParentIds = await tx
      .select({ recipientId: chatConversationParticipants.recipientId })
      .from(chatConversationParticipants)
      .where(
        and(
          eq(chatConversationParticipants.conversationId, input.conversationId),
          eq(chatConversationParticipants.recipientKind, "portal_parent"),
          eq(chatConversationParticipants.membershipStatus, "active"),
        ),
      )
    const activeSet = new Set(activeParentIds.map((r) => r.recipientId))
    const toAdd = uniqueIds.filter((id) => !activeSet.has(id))
    if (toAdd.length === 0) {
      throw new ApiError(400, "VALIDATION_ERROR", "Selected parents are already in this group.")
    }

    for (const parentAccountId of toAdd) {
      await addParentParticipantByAdmin(tx, {
        schoolId: input.schoolId,
        conversationId: input.conversationId,
        parentAccountId,
      })
    }
  })

  const info = await getClassGroupInfo({
    schoolId: input.schoolId,
    conversationId: input.conversationId,
    viewerKind: "portal_teacher",
    viewerId: input.teacherAccountId,
    staffId: input.staffId,
  })

  const db2 = getDb()
  const recipients = await db2
    .select({
      kind: chatConversationParticipants.recipientKind,
      recipientId: chatConversationParticipants.recipientId,
    })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, input.conversationId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )

  emitParticipantsUpdate({
    schoolId: input.schoolId,
    tenantId: input.tenantId,
    conversationId: input.conversationId,
    memberCount: info.memberCount,
    recipientIds: recipients.map((r) => ({
      kind: r.kind as RecipientKind,
      recipientId: r.recipientId,
    })),
  })

  for (const parentId of uniqueIds) {
    emitToRecipient({
      kind: "portal_parent",
      recipientId: parentId,
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      event: RealtimeEvents.chatParticipantsUpdate,
      payload: { conversationId: input.conversationId, memberCount: info.memberCount },
    })
  }

  return info
}

export async function removeClassGroupMember(input: {
  schoolId: string
  tenantId: string
  conversationId: string
  teacherAccountId: string
  staffId: string
  parentAccountId: string
}): Promise<ClassGroupInfoDto> {
  const conversation = await getClassGroupConversation(input.schoolId, input.conversationId)
  await assertClassGroupAdministrator({
    schoolId: input.schoolId,
    conversationId: input.conversationId,
    teacherAccountId: input.teacherAccountId,
    staffId: input.staffId,
  })

  const db = getDb()
  const [activeParent] = await db
    .select({ id: chatConversationParticipants.id })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, input.conversationId),
        eq(chatConversationParticipants.recipientKind, "portal_parent"),
        eq(chatConversationParticipants.recipientId, input.parentAccountId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )
    .limit(1)
  if (!activeParent) {
    throw new ApiError(404, "NOT_FOUND", "This parent is not an active member of the group.")
  }

  await db.transaction(async (tx) => {
    await validateEligibleParentIds(tx, {
      schoolId: input.schoolId,
      academicYearId: conversation.academicYearId!,
      sectionId: conversation.sectionId!,
      parentAccountIds: [input.parentAccountId],
    })
    await revokeParentParticipantByAdmin(tx, input.conversationId, input.parentAccountId)
  })

  const info = await getClassGroupInfo({
    schoolId: input.schoolId,
    conversationId: input.conversationId,
    viewerKind: "portal_teacher",
    viewerId: input.teacherAccountId,
    staffId: input.staffId,
  })

  const recipients = await db
    .select({
      kind: chatConversationParticipants.recipientKind,
      recipientId: chatConversationParticipants.recipientId,
    })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, input.conversationId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )

  emitParticipantsUpdate({
    schoolId: input.schoolId,
    tenantId: input.tenantId,
    conversationId: input.conversationId,
    memberCount: info.memberCount,
    recipientIds: [
      ...recipients.map((r) => ({ kind: r.kind as RecipientKind, recipientId: r.recipientId })),
      { kind: "portal_parent" as const, recipientId: input.parentAccountId },
    ],
  })

  return info
}