import { mobileApi } from "../api/client"
import { normalizeListItems } from "../../lib/normalize-portal-payloads"
import type { ConversationAvatar } from "../../types/chat-avatar"

export type ConversationSummary = {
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
  avatar: ConversationAvatar
}

export type ConversationMeta = {
  id: string
  title: string | null
  conversationType: "PRIVATE" | "CLASS_GROUP" | null
  studentId: string | null
  canSend: boolean
  readOnlyReason: string | null
  peerLastReadAt?: string | null
  avatar: ConversationAvatar
}

export async function fetchConversations(schoolCode: string, accessToken: string) {
  const payload = await mobileApi<{ items: ConversationSummary[] }>("/v1/mobile/portal/realtime/chat/conversations", {
    schoolCode,
    accessToken,
  })
  return normalizeListItems(payload)
}

export async function fetchUnreadCount(schoolCode: string, accessToken: string) {
  return mobileApi<{ count: number }>("/v1/mobile/portal/realtime/chat/conversations/unread-count", {
    schoolCode,
    accessToken,
  })
}

export async function fetchConversationMeta(
  schoolCode: string,
  accessToken: string,
  conversationId: string,
) {
  return mobileApi<{ conversation: ConversationMeta }>(
    `/v1/mobile/portal/realtime/chat/conversations/${conversationId}`,
    { schoolCode, accessToken },
  )
}

export type ChatMessage = {
  id: string
  conversationId: string
  body: string
  senderKind: string
  senderId: string
  createdAt: string
  idempotencyKey?: string
}

export async function fetchMessages(
  schoolCode: string,
  accessToken: string,
  conversationId: string,
  options?: { before?: string | null },
) {
  const before = options?.before?.trim()
  const qs = before ? `?before=${encodeURIComponent(before)}` : ""
  const payload = await mobileApi<{ items: ChatMessage[]; nextBefore: string | null; peerLastReadAt?: string | null }>(
    `/v1/mobile/portal/realtime/chat/conversations/${conversationId}/messages${qs}`,
    { schoolCode, accessToken },
  )
  return normalizeListItems(payload)
}

export async function sendMessage(
  schoolCode: string,
  accessToken: string,
  conversationId: string,
  input: { body: string; idempotencyKey: string; clientMessageId?: string },
) {
  return mobileApi<{ message: ChatMessage; duplicate?: boolean }>(
    `/v1/mobile/portal/realtime/chat/conversations/${conversationId}/messages`,
    {
      schoolCode,
      accessToken,
      method: "POST",
      body: JSON.stringify(input),
    },
  )
}

export async function markConversationRead(schoolCode: string, accessToken: string, conversationId: string) {
  return mobileApi<{ readAt: string }>(
    `/v1/mobile/portal/realtime/chat/conversations/${conversationId}/read`,
    {
      schoolCode,
      accessToken,
      method: "POST",
      body: JSON.stringify({}),
    },
  )
}

export type TeacherChatContact = {
  studentId: string
  studentName: string
  studentNumber: string | null
  parentAccountId: string
  parentProfileId: string
  parentName: string
  relationshipType: string | null
  gradeName: string
  sectionName: string
  conversationId: string | null
}

export async function searchContacts(schoolCode: string, accessToken: string, query?: string) {
  const q = query?.trim()
  const qs = q ? `?q=${encodeURIComponent(q)}` : ""
  const payload = await mobileApi<{ items: TeacherChatContact[] }>(`/v1/mobile/portal/realtime/chat/contacts${qs}`, {
    schoolCode,
    accessToken,
  })
  return normalizeListItems(payload)
}

export async function openPrivateConversation(
  schoolCode: string,
  accessToken: string,
  input: { studentId: string; parentAccountId: string },
) {
  return mobileApi<{ conversation: ConversationMeta }>("/v1/mobile/portal/realtime/chat/conversations/private", {
    schoolCode,
    accessToken,
    method: "POST",
    body: JSON.stringify(input),
  })
}

export type ClassGroupMember = {
  parentAccountId: string | null
  staffAccountId: string | null
  displayName: string
  role: "group_admin" | "parent"
  participantRole: "admin" | "read_only" | "member"
  studentNames: string[]
  photoUrl: string | null
  avatarSeed: string
}

export type ClassGroupInfo = {
  conversationId: string
  title: string | null
  academicYearName: string | null
  gradeName: string | null
  sectionName: string | null
  memberCount: number
  canManageMembers: boolean
  administrators: Array<{ staffAccountId: string; displayName: string; photoUrl: string | null }>
  avatar: ConversationAvatar
  members: ClassGroupMember[]
}

export type EligibleGroupParent = {
  parentAccountId: string
  parentName: string
  studentNames: string[]
  photoUrl: string | null
  avatarSeed: string
}

export async function fetchClassGroupInfo(schoolCode: string, accessToken: string, conversationId: string) {
  return mobileApi<{ group: ClassGroupInfo }>(
    `/v1/mobile/portal/realtime/chat/conversations/${conversationId}/group`,
    { schoolCode, accessToken },
  )
}

export async function searchEligibleGroupMembers(
  schoolCode: string,
  accessToken: string,
  conversationId: string,
  query?: string,
) {
  const q = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""
  const payload = await mobileApi<{ items: EligibleGroupParent[] }>(
    `/v1/mobile/portal/realtime/chat/conversations/${conversationId}/eligible-members${q}`,
    { schoolCode, accessToken },
  )
  return normalizeListItems(payload)
}

export async function addClassGroupMembers(
  schoolCode: string,
  accessToken: string,
  conversationId: string,
  parentAccountIds: string[],
) {
  return mobileApi<{ group: ClassGroupInfo }>(
    `/v1/mobile/portal/realtime/chat/conversations/${conversationId}/members`,
    {
      schoolCode,
      accessToken,
      method: "POST",
      body: JSON.stringify({ parentAccountIds }),
    },
  )
}

export async function removeClassGroupMember(
  schoolCode: string,
  accessToken: string,
  conversationId: string,
  parentAccountId: string,
) {
  return mobileApi<{ group: ClassGroupInfo }>(
    `/v1/mobile/portal/realtime/chat/conversations/${conversationId}/members/${parentAccountId}`,
    { schoolCode, accessToken, method: "DELETE" },
  )
}