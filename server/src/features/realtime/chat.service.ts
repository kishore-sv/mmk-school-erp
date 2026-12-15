import { and, count, desc, eq, gt, ne, not, sql } from "drizzle-orm"

import { getDb } from "../../db"
import {
  chatConversationParticipants,
  chatConversations,
  chatMessageReads,
  chatMessages,
  grades,
  sections,
  students,
} from "../../db/schema"
import type { ChatMessageDto } from "../../realtime/protocol"
import { RealtimeEvents } from "../../realtime/protocol"
import { ApiError } from "../platform/errors"
import { emitChatConversation, emitToRecipient } from "./realtime.emit"
import type { RecipientKind } from "./recipient"
import { buildClassGroupColorIndexMap } from "./chat/class-group-color-index"
import {
  avatarForConversationMeta,
  loadAvatarLookupMaps,
  resolveConversationAvatar,
  type ConversationAvatarDto,
} from "./chat/conversation-avatar"
import { notifyChatMessageRecipients } from "./chat/chat-notifications.service"
import { canParticipantSendMessage } from "./chat/chat-permissions"
import { provisionPortalUserConversations } from "./chat/chat-provisioning.service"

export type ConversationListItem = {
  id: string
  title: string | null
  conversationType: "PRIVATE" | "CLASS_GROUP" | null
  studentId: string | null
  studentName: string | null
  gradeName: string | null
  sectionName: string | null
  updatedAt: string
  lastMessagePreview: string | null
  unreadCount: number
  canSend: boolean
  readOnlyReason: string | null
  avatar: ConversationAvatarDto
}

function messageDto(row: typeof chatMessages.$inferSelect): ChatMessageDto {
  return {
    id: row.id,
    conversationId: row.conversationId,
    body: row.body,
    senderKind: row.senderKind,
    senderId: row.senderId,
    createdAt: row.createdAt.toISOString(),
    idempotencyKey: row.idempotencyKey,
  }
}

async function privatePeerLastReadAt(input: {
  schoolId: string
  conversationId: string
  viewerKind: RecipientKind
  viewerId: string
}): Promise<string | null> {
  const db = getDb()
  const [conversation] = await db
    .select({ conversationType: chatConversations.conversationType })
    .from(chatConversations)
    .where(and(eq(chatConversations.id, input.conversationId), eq(chatConversations.schoolId, input.schoolId)))
    .limit(1)
  if (conversation?.conversationType !== "PRIVATE") {
    return null
  }
  const [peer] = await db
    .select({ lastReadAt: chatConversationParticipants.lastReadAt })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.conversationId, input.conversationId),
        eq(chatConversationParticipants.schoolId, input.schoolId),
        eq(chatConversationParticipants.membershipStatus, "active"),
        not(
          and(
            eq(chatConversationParticipants.recipientKind, input.viewerKind),
            eq(chatConversationParticipants.recipientId, input.viewerId),
          ),
        ),
      ),
    )
    .limit(1)
  return peer?.lastReadAt?.toISOString() ?? null
}

async function getActiveParticipant(
  schoolId: string,
  conversationId: string,
  kind: RecipientKind,
  recipientId: string,
) {
  const db = getDb()
  const [row] = await db
    .select({
      id: chatConversationParticipants.id,
      participantRole: chatConversationParticipants.participantRole,
      membershipStatus: chatConversationParticipants.membershipStatus,
    })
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
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this conversation.")
  }
  return row
}

async function assertParticipant(
  schoolId: string,
  conversationId: string,
  kind: RecipientKind,
  recipientId: string,
) {
  await getActiveParticipant(schoolId, conversationId, kind, recipientId)
}

export async function listConversations(input: {
  schoolId: string
  tenantId: string
  kind: RecipientKind
  recipientId: string
  staffId?: string | null
  parentProfileId?: string | null
}): Promise<ConversationListItem[]> {
  if (input.kind === "portal_teacher" || input.kind === "portal_parent") {
    await provisionPortalUserConversations({
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      kind: input.kind,
      accountId: input.recipientId,
      staffId: input.staffId,
      parentProfileId: input.parentProfileId,
    })
  }

  const db = getDb()
  const rows = await db
    .select({
      id: chatConversations.id,
      title: chatConversations.title,
      conversationType: chatConversations.conversationType,
      studentId: chatConversations.studentId,
      parentAccountId: chatConversations.parentAccountId,
      sectionId: chatConversations.sectionId,
      studentName: students.displayName,
      gradeName: grades.name,
      sectionName: sections.name,
      createdAt: chatConversations.createdAt,
      updatedAt: chatConversations.updatedAt,
      messagingEnabled: chatConversations.messagingEnabled,
      participantRole: chatConversationParticipants.participantRole,
      lastReadAt: chatConversationParticipants.lastReadAt,
    })
    .from(chatConversations)
    .innerJoin(
      chatConversationParticipants,
      eq(chatConversationParticipants.conversationId, chatConversations.id),
    )
    .leftJoin(students, eq(students.id, chatConversations.studentId))
    .leftJoin(grades, eq(grades.id, chatConversations.gradeId))
    .leftJoin(sections, eq(sections.id, chatConversations.sectionId))
    .where(
      and(
        eq(chatConversations.schoolId, input.schoolId),
        eq(chatConversationParticipants.recipientKind, input.kind),
        eq(chatConversationParticipants.recipientId, input.recipientId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )
    .orderBy(desc(chatConversations.updatedAt))

  const { teacherByConversation, parentByAccount } = await loadAvatarLookupMaps(
    input.schoolId,
    rows,
    input.kind,
  )

  const hasClassGroups = rows.some((row) => row.conversationType === "CLASS_GROUP")
  const classGroupColorIndexBySection = hasClassGroups
    ? await buildClassGroupColorIndexMap(input.schoolId)
    : undefined

  const items: ConversationListItem[] = []
  for (const row of rows) {
    const [lastMessage] = await db
      .select({ body: chatMessages.body, createdAt: chatMessages.createdAt })
      .from(chatMessages)
      .where(and(eq(chatMessages.conversationId, row.id), eq(chatMessages.schoolId, input.schoolId)))
      .orderBy(desc(chatMessages.createdAt))
      .limit(1)

    const unreadConditions = [
      eq(chatMessages.conversationId, row.id),
      eq(chatMessages.schoolId, input.schoolId),
      ne(chatMessages.senderId, input.recipientId),
    ]
    if (row.lastReadAt) {
      unreadConditions.push(gt(chatMessages.createdAt, row.lastReadAt))
    }

    const [unread] = await db
      .select({ value: count() })
      .from(chatMessages)
      .where(and(...unreadConditions))

    const sendPolicy = canParticipantSendMessage({
      conversationType: row.conversationType,
      participantRole: row.participantRole,
      messagingEnabled: row.messagingEnabled,
    })

    const avatar = resolveConversationAvatar({
      schoolId: input.schoolId,
      viewerKind: input.kind,
      conversation: {
        id: row.id,
        title: row.title,
        conversationType: row.conversationType,
        parentAccountId: row.parentAccountId,
        sectionId: row.sectionId,
        gradeName: row.gradeName,
        sectionName: row.sectionName,
      },
      teacherByConversation,
      parentByAccount,
      classGroupColorIndexBySection,
    })

    const lastActivityAt = lastMessage?.createdAt ?? row.createdAt

    items.push({
      id: row.id,
      title: row.title,
      conversationType: row.conversationType,
      studentId: row.studentId,
      studentName: row.studentName,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      updatedAt: lastActivityAt.toISOString(),
      lastMessagePreview: lastMessage?.body ?? null,
      unreadCount: Number(unread?.value ?? 0),
      canSend: sendPolicy.canSend,
      readOnlyReason: sendPolicy.reason,
      avatar,
    })
  }

  items.sort((a, b) => {
    const byActivity = Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    if (byActivity !== 0) {
      return byActivity
    }
    if (b.unreadCount !== a.unreadCount) {
      return b.unreadCount - a.unreadCount
    }
    return a.id.localeCompare(b.id)
  })
  return items
}

export async function getConversationMeta(input: {
  schoolId: string
  conversationId: string
  kind: RecipientKind
  recipientId: string
}) {
  const participant = await getActiveParticipant(
    input.schoolId,
    input.conversationId,
    input.kind,
    input.recipientId,
  )
  const db = getDb()
  const [conversation] = await db
    .select()
    .from(chatConversations)
    .where(and(eq(chatConversations.id, input.conversationId), eq(chatConversations.schoolId, input.schoolId)))
    .limit(1)
  if (!conversation) {
    throw new ApiError(404, "NOT_FOUND", "Conversation not found.")
  }
  const sendPolicy = canParticipantSendMessage({
    conversationType: conversation.conversationType,
    participantRole: participant.participantRole,
    messagingEnabled: conversation.messagingEnabled,
  })
  const avatar = await avatarForConversationMeta(input.schoolId, input.kind, conversation.id)
  const peerLastReadAt = await privatePeerLastReadAt({
    schoolId: input.schoolId,
    conversationId: input.conversationId,
    viewerKind: input.kind,
    viewerId: input.recipientId,
  })

  return {
    id: conversation.id,
    title: conversation.title,
    conversationType: conversation.conversationType,
    studentId: conversation.studentId,
    canSend: sendPolicy.canSend,
    readOnlyReason: sendPolicy.reason,
    peerLastReadAt,
    avatar: avatar ?? {
      kind: "class_group",
      photoUrl: null,
      seed: conversation.id,
      displayName: conversation.title?.trim() || "Conversation",
    },
  }
}

export async function listMessages(input: {
  schoolId: string
  conversationId: string
  kind: RecipientKind
  recipientId: string
  limit?: number
  before?: string | null
}) {
  await assertParticipant(input.schoolId, input.conversationId, input.kind, input.recipientId)
  const db = getDb()
  const limit = Math.min(input.limit ?? 50, 100)
  const conditions = [
    eq(chatMessages.schoolId, input.schoolId),
    eq(chatMessages.conversationId, input.conversationId),
  ]
  if (input.before) {
    conditions.push(sql`${chatMessages.createdAt} < ${new Date(input.before)}`)
  }
  const rows = await db
    .select()
    .from(chatMessages)
    .where(and(...conditions))
    .orderBy(desc(chatMessages.createdAt))
    .limit(limit)
  const items = rows.map(messageDto).reverse()
  const peerLastReadAt = await privatePeerLastReadAt({
    schoolId: input.schoolId,
    conversationId: input.conversationId,
    viewerKind: input.kind,
    viewerId: input.recipientId,
  })
  return {
    items,
    nextBefore: rows.length === limit ? rows[rows.length - 1]?.createdAt.toISOString() ?? null : null,
    peerLastReadAt,
  }
}

export async function sendMessage(input: {
  schoolId: string
  tenantId: string
  conversationId: string
  senderKind: RecipientKind
  senderId: string
  body: string
  idempotencyKey: string
  clientMessageId?: string
}) {
  const participant = await getActiveParticipant(
    input.schoolId,
    input.conversationId,
    input.senderKind,
    input.senderId,
  )
  const db = getDb()
  const [conversation] = await db
    .select()
    .from(chatConversations)
    .where(and(eq(chatConversations.id, input.conversationId), eq(chatConversations.schoolId, input.schoolId)))
    .limit(1)
  if (!conversation) {
    throw new ApiError(404, "NOT_FOUND", "Conversation not found.")
  }
  const sendPolicy = canParticipantSendMessage({
    conversationType: conversation.conversationType,
    participantRole: participant.participantRole,
    messagingEnabled: conversation.messagingEnabled,
  })
  if (!sendPolicy.canSend) {
    throw new ApiError(403, "FORBIDDEN", sendPolicy.reason ?? "You cannot send messages in this conversation.")
  }

  const existing = await db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.conversationId, input.conversationId),
        eq(chatMessages.idempotencyKey, input.idempotencyKey),
      ),
    )
    .limit(1)
  if (existing[0]) {
    return { message: messageDto(existing[0]), duplicate: true }
  }
  const trimmed = input.body.trim()
  if (!trimmed) {
    throw new ApiError(400, "VALIDATION_ERROR", "Message body is required.")
  }
  const [row] = await db
    .insert(chatMessages)
    .values({
      conversationId: input.conversationId,
      schoolId: input.schoolId,
      senderKind: input.senderKind,
      senderId: input.senderId,
      body: trimmed,
      idempotencyKey: input.idempotencyKey,
    })
    .returning()
  if (!row) {
    throw new ApiError(500, "INTERNAL", "Message could not be saved.")
  }
  await db
    .update(chatConversations)
    .set({ updatedAt: row.createdAt })
    .where(eq(chatConversations.id, input.conversationId))
  const dto = messageDto(row)
  emitChatConversation(input.schoolId, input.conversationId, RealtimeEvents.chatMessageNew, dto, input.tenantId)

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

  for (const recipient of recipients) {
    if (recipient.kind === input.senderKind && recipient.recipientId === input.senderId) {
      continue
    }
    emitToRecipient({
      kind: recipient.kind,
      recipientId: recipient.recipientId,
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      event: RealtimeEvents.chatMessageNew,
      payload: dto,
    })
  }

  await notifyChatMessageRecipients({
    schoolId: input.schoolId,
    tenantId: input.tenantId,
    conversationId: input.conversationId,
    conversationType: conversation.conversationType ?? "PRIVATE",
    messageId: row.id,
    senderKind: input.senderKind,
    senderId: input.senderId,
    recipients: recipients.map((recipient) => ({
      kind: recipient.kind,
      recipientId: recipient.recipientId,
    })),
    contextTitle: conversation.title ?? "Conversation",
    studentId: conversation.studentId,
  })

  return { message: dto, duplicate: false, clientMessageId: input.clientMessageId }
}

export async function markConversationRead(input: {
  schoolId: string
  tenantId: string
  conversationId: string
  readerKind: RecipientKind
  readerId: string
}) {
  await assertParticipant(input.schoolId, input.conversationId, input.readerKind, input.readerId)
  const db = getDb()
  const readAt = new Date()
  await db
    .update(chatConversationParticipants)
    .set({ lastReadAt: readAt })
    .where(
      and(
        eq(chatConversationParticipants.conversationId, input.conversationId),
        eq(chatConversationParticipants.recipientKind, input.readerKind),
        eq(chatConversationParticipants.recipientId, input.readerId),
      ),
    )

  const [latest] = await db
    .select({ id: chatMessages.id })
    .from(chatMessages)
    .where(and(eq(chatMessages.conversationId, input.conversationId), eq(chatMessages.schoolId, input.schoolId)))
    .orderBy(desc(chatMessages.createdAt))
    .limit(1)
  if (latest) {
    await markMessageRead({
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      conversationId: input.conversationId,
      messageId: latest.id,
      readerKind: input.readerKind,
      readerId: input.readerId,
    })
  }
  return { readAt: readAt.toISOString() }
}

export async function markMessageRead(input: {
  schoolId: string
  tenantId: string
  conversationId: string
  messageId: string
  readerKind: RecipientKind
  readerId: string
}) {
  await assertParticipant(input.schoolId, input.conversationId, input.readerKind, input.readerId)
  const db = getDb()
  const [message] = await db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.id, input.messageId),
        eq(chatMessages.conversationId, input.conversationId),
        eq(chatMessages.schoolId, input.schoolId),
      ),
    )
    .limit(1)
  if (!message) {
    throw new ApiError(404, "NOT_FOUND", "Message not found.")
  }
  const readAt = new Date()
  await db
    .insert(chatMessageReads)
    .values({
      messageId: input.messageId,
      schoolId: input.schoolId,
      readerKind: input.readerKind,
      readerId: input.readerId,
      readAt,
    })
    .onConflictDoNothing()
  const readPayload = {
    conversationId: input.conversationId,
    messageId: input.messageId,
    readerId: input.readerId,
    readAt: readAt.toISOString(),
  }
  emitChatConversation(
    input.schoolId,
    input.conversationId,
    RealtimeEvents.chatReadUpdate,
    readPayload,
    input.tenantId,
  )
  const senderKind = message.senderKind as RecipientKind
  if (
    !(senderKind === input.readerKind && message.senderId === input.readerId)
  ) {
    emitToRecipient({
      kind: senderKind,
      recipientId: message.senderId,
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      event: RealtimeEvents.chatReadUpdate,
      payload: readPayload,
    })
  }
  return { readAt: readAt.toISOString() }
}

export async function unreadMessageCount(input: {
  schoolId: string
  kind: RecipientKind
  recipientId: string
}): Promise<number> {
  const db = getDb()
  const participants = await db
    .select({
      conversationId: chatConversationParticipants.conversationId,
      lastReadAt: chatConversationParticipants.lastReadAt,
    })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.schoolId, input.schoolId),
        eq(chatConversationParticipants.recipientKind, input.kind),
        eq(chatConversationParticipants.recipientId, input.recipientId),
        eq(chatConversationParticipants.membershipStatus, "active"),
      ),
    )

  let total = 0
  for (const participant of participants) {
    const conditions = [
      eq(chatMessages.conversationId, participant.conversationId),
      eq(chatMessages.schoolId, input.schoolId),
      ne(chatMessages.senderId, input.recipientId),
    ]
    if (participant.lastReadAt) {
      conditions.push(gt(chatMessages.createdAt, participant.lastReadAt))
    }
    const [row] = await db.select({ value: count() }).from(chatMessages).where(and(...conditions))
    total += Number(row?.value ?? 0)
  }
  return total
}