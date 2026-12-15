export {
  AwsSesEmailProvider,
  ConsoleEmailProvider,
  EmailSendError,
  EmailService,
  ResendEmailProvider,
  createEmailProvider,
  normalizeResendError,
  resendEventToStatus,
  shouldApplyEmailStatusUpdate,
  validateEmailProviderConfig,
  verifyResendWebhook,
  wrapTransactionalHtml,
  wrapTransactionalText,
  type EmailJobStatus,
  type VerifiedResendWebhook,
  type EmailProvider,
  type EmailProviderName,
  type EmailServiceConfig,
  type NormalizedEmailError,
  type SendEmailInput,
  type SendEmailResult,
} from "@mmk/email"

export type { EmailJobPayload, EmailPriority } from "./types"
export type { EmailMessage, EmailResult } from "./types"