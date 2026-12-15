import { and, eq, inArray } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  chatConversationParticipants,
  chatConversations,
  grades,
  parentAccounts,
  parentProfiles,
  sections,
  staffAccounts,
  staffProfiles,
} from "../../../db/schema"
import { assetUrl } from "../../../storage/asset-url"
import type { RecipientKind } from "../recipient"
import { buildClassGroupColorIndexMap } from "./class-group-color-index"
import { formatClassGroupAvatarLabel } from "./class-group-avatar-label"

export type ConversationAvatarDto = {
  kind: "class_group" | "parent" | "teacher"
  photoUrl: string | null
  /** Parent profile id for gradients, or conversation id for class groups */
  seed: string
  displayName: string
  /** Class/section group color slot (0, 1, …); use `colorIndex % 10` on the client. */
  colorIndex?: number
  /** Shown inside class group avatars, e.g. `5-a`. */
  shortLabel?: string
}

export async function teacherAvatarsForConversations(
  schoolId: string,
  conversationIds: string[],
): Promise<Map<string, ConversationAvatarDto>> {
  const map = new Map<string, ConversationAvatarDto>()
  if (conversationIds.length === 0) {
    return map
  }

  const rows = await getDb()
    .select({
      conversationId: chatConversationParticipants.conversationId,
      displayName: staffProfiles.displayName,
      photoObjectKey: staffProfiles.photoObjectKey,
    })
    .from(chatConversationParticipants)
    .innerJoin(staffAccounts, eq(staffAccounts.id, chatConversationParticipants.recipientId))
    .innerJoin(staffProfiles, eq(staffProfiles.id, staffAccounts.staffId))
    .where(
      and(
        eq(chatConversationParticipants.schoolId, schoolId),
        inArray(chatConversationParticipants.conversationId, conversationIds),
        eq(chatConversationParticipants.recipientKind, "portal_teacher"),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )

  for (const row of rows) {
    if (map.has(row.conversationId)) {
      continue
    }
    map.set(row.conversationId, {
      kind: "teacher",
      photoUrl: await assetUrl(row.photoObjectKey),
      seed: row.conversationId,
      displayName: row.displayName,
    })
  }
  return map
}

export async function parentAvatarsForConversations(
  schoolId: string,
  parentAccountIds: string[],
): Promise<Map<string, ConversationAvatarDto>> {
  const map = new Map<string, ConversationAvatarDto>()
  const uniqueIds = [...new Set(parentAccountIds.filter(Boolean))]
  if (uniqueIds.length === 0) {
    return map
  }

  const rows = await getDb()
    .select({
      parentAccountId: parentAccounts.id,
      displayName: parentProfiles.fullName,
      parentProfileId: parentProfiles.id,
      photoObjectKey: parentProfiles.photoObjectKey,
    })
    .from(parentAccounts)
    .innerJoin(parentProfiles, eq(parentProfiles.id, parentAccounts.parentProfileId))
    .where(and(eq(parentAccounts.schoolId, schoolId), inArray(parentAccounts.id, uniqueIds)))

  for (const row of rows) {
    map.set(row.parentAccountId, {
      kind: "parent",
      photoUrl: await assetUrl(row.photoObjectKey),
      seed: row.parentProfileId,
      displayName: row.displayName,
    })
  }
  return map
}

export function classGroupAvatar(
  conversationId: string,
  title: string | null,
  colorIndex?: number,
  gradeName?: string | null,
  sectionName?: string | null,
): ConversationAvatarDto {
  return {
    kind: "class_group",
    photoUrl: null,
    seed: conversationId,
    displayName: title?.trim() || "Class group",
    shortLabel: formatClassGroupAvatarLabel(gradeName, sectionName),
    ...(colorIndex !== undefined ? { colorIndex } : {}),
  }
}

export function resolveConversationAvatar(input: {
  schoolId: string
  viewerKind: RecipientKind
  conversation: {
    id: string
    title: string | null
    conversationType: "PRIVATE" | "CLASS_GROUP" | null
    parentAccountId: string | null
    sectionId?: string | null
    gradeName?: string | null
    sectionName?: string | null
  }
  teacherByConversation: Map<string, ConversationAvatarDto>
  parentByAccount: Map<string, ConversationAvatarDto>
  classGroupColorIndexBySection?: Map<string, number>
}): ConversationAvatarDto {
  const { conversation, viewerKind } = input
  if (conversation.conversationType === "CLASS_GROUP") {
    const colorIndex =
      conversation.sectionId && input.classGroupColorIndexBySection
        ? input.classGroupColorIndexBySection.get(conversation.sectionId)
        : undefined
    return classGroupAvatar(
      conversation.id,
      conversation.title,
      colorIndex,
      conversation.gradeName,
      conversation.sectionName,
    )
  }

  if (viewerKind === "portal_parent") {
    const teacher = input.teacherByConversation.get(conversation.id)
    if (teacher) {
      return teacher
    }
    return {
      kind: "teacher",
      photoUrl: null,
      seed: conversation.id,
      displayName: conversation.title?.trim() || "Teacher",
    }
  }

  if (conversation.parentAccountId) {
    const parent = input.parentByAccount.get(conversation.parentAccountId)
    if (parent) {
      return parent
    }
  }

  return {
    kind: "parent",
    photoUrl: null,
    seed: conversation.parentAccountId ?? conversation.id,
    displayName: conversation.title?.trim() || "Parent",
  }
}

export async function loadAvatarLookupMaps(
  schoolId: string,
  rows: Array<{
    id: string
    conversationType: "PRIVATE" | "CLASS_GROUP" | null
    parentAccountId: string | null
  }>,
  viewerKind: RecipientKind,
) {
  const privateIds = rows.filter((r) => r.conversationType === "PRIVATE").map((r) => r.id)
  const parentAccountIds = rows
    .filter((r) => r.conversationType === "PRIVATE" && r.parentAccountId)
    .map((r) => r.parentAccountId!)

  const teacherByConversation =
    viewerKind === "portal_parent" ? await teacherAvatarsForConversations(schoolId, privateIds) : new Map()
  const parentByAccount =
    viewerKind === "portal_teacher" ? await parentAvatarsForConversations(schoolId, parentAccountIds) : new Map()

  return { teacherByConversation, parentByAccount }
}

export async function avatarForConversationMeta(
  schoolId: string,
  viewerKind: RecipientKind,
  conversationId: string,
): Promise<ConversationAvatarDto | null> {
  const [conversation] = await getDb()
    .select({
      id: chatConversations.id,
      title: chatConversations.title,
      conversationType: chatConversations.conversationType,
      parentAccountId: chatConversations.parentAccountId,
      sectionId: chatConversations.sectionId,
      gradeName: grades.name,
      sectionName: sections.name,
    })
    .from(chatConversations)
    .leftJoin(grades, eq(grades.id, chatConversations.gradeId))
    .leftJoin(sections, eq(sections.id, chatConversations.sectionId))
    .where(and(eq(chatConversations.id, conversationId), eq(chatConversations.schoolId, schoolId)))
    .limit(1)
  if (!conversation) {
    return null
  }
  const { teacherByConversation, parentByAccount } = await loadAvatarLookupMaps(schoolId, [conversation], viewerKind)
  const classGroupColorIndexBySection =
    conversation.conversationType === "CLASS_GROUP" ? await buildClassGroupColorIndexMap(schoolId) : undefined
  return resolveConversationAvatar({
    schoolId,
    viewerKind,
    conversation,
    teacherByConversation,
    parentByAccount,
    classGroupColorIndexBySection,
  })
}