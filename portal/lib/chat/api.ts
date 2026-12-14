import { portalApi } from "@/lib/api"
import type { ConversationAvatar } from "@/lib/chat/conversation-avatar-types"
import type { ChatMessageDto } from "@/lib/realtime/protocol"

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

export async function fetchConversations() {
  return portalApi<{ items: ConversationListItem[] }>("/realtime/chat/conversations")
}

export async function fetchChatUnreadCount() {
  return portalApi<{ count: number }>("/realtime/chat/conversations/unread-count")
}

export async function fetchConversationMessages(conversationId: string, before?: string | null) {
  const query = before ? `?before=${encodeURIComponent(before)}` : ""
  return portalApi<{ items: ChatMessageDto[]; nextBefore: string | null; peerLastReadAt?: string | null }>(
    `/realtime/chat/conversations/${conversationId}/messages${query}`,
  )
}

export async function sendConversationMessage(
  conversationId: string,
  body: string,
  idempotencyKey: string,
  clientMessageId?: string,
) {
  return portalApi<{ message: ChatMessageDto; duplicate: boolean; clientMessageId?: string }>(
    `/realtime/chat/conversations/${conversationId}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ body, idempotencyKey, clientMessageId }),
    },
  )
}

export async function markConversationRead(conversationId: string) {
  return portalApi<{ readAt: string }>(`/realtime/chat/conversations/${conversationId}/read`, { method: "POST" })
}

export async function searchTeacherChatContacts(query: string) {
  const q = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""
  return portalApi<{ items: TeacherChatContact[] }>(`/realtime/chat/contacts${q}`)
}

export async function openPrivateConversation(studentId: string, parentAccountId: string) {
  return portalApi<{ conversation: ConversationMeta }>("/realtime/chat/conversations/private", {
    method: "POST",
    body: JSON.stringify({ studentId, parentAccountId }),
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

export async function fetchClassGroupInfo(conversationId: string) {
  return portalApi<{ group: ClassGroupInfo }>(`/realtime/chat/conversations/${conversationId}/group`)
}

export async function searchEligibleGroupMembers(conversationId: string, query?: string) {
  const q = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""
  return portalApi<{ items: EligibleGroupParent[] }>(
    `/realtime/chat/conversations/${conversationId}/eligible-members${q}`,
  )
}

export async function addClassGroupMembers(conversationId: string, parentAccountIds: string[]) {
  return portalApi<{ group: ClassGroupInfo }>(`/realtime/chat/conversations/${conversationId}/members`, {
    method: "POST",
    body: JSON.stringify({ parentAccountIds }),
  })
}

export async function removeClassGroupMember(conversationId: string, parentAccountId: string) {
  return portalApi<{ group: ClassGroupInfo }>(
    `/realtime/chat/conversations/${conversationId}/members/${parentAccountId}`,
    { method: "DELETE" },
  )
}