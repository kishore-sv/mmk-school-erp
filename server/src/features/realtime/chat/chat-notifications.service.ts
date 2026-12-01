import { createNotificationsTransactional } from "../notifications/notification-create.service"
import { scheduleDeliverNotificationsAfterCreate } from "../notifications/deliver-after-create.service"
import type { RecipientKind } from "../recipient"

export async function notifyChatMessageRecipients(input: {
  schoolId: string
  tenantId: string
  conversationId: string
  conversationType: "PRIVATE" | "CLASS_GROUP"
  messageId: string
  senderKind: RecipientKind
  senderId: string
  recipients: Array<{ kind: RecipientKind; recipientId: string }>
  contextTitle: string
  studentId?: string | null
}): Promise<void> {
  const filtered = input.recipients.filter(
    (recipient) => !(recipient.kind === input.senderKind && recipient.recipientId === input.senderId),
  )
  if (filtered.length === 0) {
    return
  }

  const created = await createNotificationsTransactional({
    type: "CHAT_MESSAGE_RECEIVED",
    variables: {
      contextTitle: input.contextTitle,
    },
    recipients: filtered.map((recipient) => ({
      kind: recipient.kind,
      recipientId: recipient.recipientId,
    })),
    schoolId: input.schoolId,
    tenantId: input.tenantId,
    metadata: {
      conversationId: input.conversationId,
      conversationType: input.conversationType,
      messageId: input.messageId,
      studentId: input.studentId ?? null,
    },
    actionParams: {
      conversationId: input.conversationId,
      studentId: input.studentId ?? undefined,
    },
    sourceModule: "chat",
    sourceEntityId: input.messageId,
    idempotencyKey: `chat-message:${input.messageId}`,
  })

  if (!created.idempotent) {
    scheduleDeliverNotificationsAfterCreate(created.recipients)
  }
}