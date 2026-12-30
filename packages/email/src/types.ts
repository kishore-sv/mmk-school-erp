export type EmailProviderName = "console" | "resend" | "ses"

export type EmailAttachmentInput = {
  filename: string
  content: Uint8Array
}

export type SendEmailInput = {
  from: string
  replyTo?: string
  /** Primary recipient (legacy); combined with `toList` when present. */
  to: string
  /** Additional To recipients when sending one message to many. */
  toList?: string[]
  cc?: string[]
  bcc?: string[]
  subject: string
  text: string
  html: string
  idempotencyKey?: string
  attachments?: EmailAttachmentInput[]
}

export type SendEmailResult = {
  /** Provider accepted the message for delivery (not recipient delivery). */
  accepted: boolean
  provider: EmailProviderName
  providerMessageId: string | null
}

export type NormalizedEmailError = {
  code: string
  message: string
  retryable: boolean
  statusCode?: number
}

export class EmailSendError extends Error {
  readonly normalized: NormalizedEmailError

  constructor(normalized: NormalizedEmailError) {
    super(normalized.message)
    this.name = "EmailSendError"
    this.normalized = normalized
  }
}

export interface EmailProvider {
  readonly name: EmailProviderName
  sendEmail(input: SendEmailInput): Promise<SendEmailResult>
  sendBatch?(inputs: SendEmailInput[]): Promise<SendEmailResult[]>
}

export type EmailServiceConfig = {
  providerName: EmailProviderName
  from: string
  replyTo?: string
  resendApiKey?: string
}