import { and, asc, desc, eq, gt, sql } from "drizzle-orm"

import { getDb } from "../../db"
import {
  chatConversationParticipants,
  chatConversations,
  chatMessageReads,
  chatMessages,
} from "../../db/schema"
import type { ChatMessageDto } from "../../realtime/protocol"
import { RealtimeEvents } from "../../realtime/protocol"
import { ApiError } from "../platform/errors"
import { emitChatConversation } from "./realtime.emit"
import type { RecipientKind } from "./recipient"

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

async function assertParticipant(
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
      ),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this conversation.")
  }
}

export async function listConversations(input: {
  schoolId: string
  kind: RecipientKind
  recipientId: string
}) {
  const db = getDb()
  const rows = await db
    .select({
      id: chatConversations.id,
      title: chatConversations.title,
      updatedAt: chatConversations.updatedAt,
    })
    .from(chatConversations)
    .innerJoin(
      chatConversationParticipants,
      eq(chatConversationParticipants.conversationId, chatConversations.id),
    )
    .where(
      and(
        eq(chatConversations.schoolId, input.schoolId),
        eq(chatConversationParticipants.recipientKind, input.kind),
        eq(chatConversationParticipants.recipientId, input.recipientId),
      ),
    )
    .orderBy(desc(chatConversations.updatedAt))
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt.toISOString(),
  }))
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
  return {
    items,
    nextBefore: rows.length === limit ? rows[rows.length - 1]?.createdAt.toISOString() ?? null : null,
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
  await assertParticipant(input.schoolId, input.conversationId, input.senderKind, input.senderId)
  const db = getDb()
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
  return { message: dto, duplicate: false, clientMessageId: input.clientMessageId }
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
  emitChatConversation(
    input.schoolId,
    input.conversationId,
    RealtimeEvents.chatReadUpdate,
    {
      conversationId: input.conversationId,
      messageId: input.messageId,
      readerId: input.readerId,
      readAt: readAt.toISOString(),
    },
    input.tenantId,
  )
  return { readAt: readAt.toISOString() }
}

export async function unreadMessageCount(_input: {
  schoolId: string
  kind: RecipientKind
  recipientId: string
}): Promise<number> {
  return 0
}