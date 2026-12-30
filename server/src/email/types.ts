export type EmailPriority = "critical" | "high" | "normal" | "low"

export type EmailMessage = {
  to: string
  subject: string
  text: string
  html: string
}

export type EmailResult = {
  delivered: boolean
  provider: string
  messageId: string | null
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<EmailResult>
}

export type EmailComposeOptions = {
  skipTransactionalWrap?: boolean
  composedEmailId?: string
}

export type EmailJobPayload = {
  id: string
  emailJobId: string
  priority: EmailPriority
  jobType: string
  to: string
  toList?: string[]
  subject: string
  text: string
  html: string
  idempotencyKey: string
  attempt: number
  maxAttempts: number
  correlationId: string | null
  schoolId?: string | null
  devOnlyOtp?: string
  from?: string
  replyTo?: string
  cc?: string[]
  bcc?: string[]
  composeOptions?: EmailComposeOptions
  attachmentUploadIds?: string[]
}
