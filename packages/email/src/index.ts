export { EmailService, validateEmailProviderConfig } from "./email-service"
export { createEmailProvider } from "./create-provider"
export { normalizeResendError } from "./errors"
export { ConsoleEmailProvider } from "./providers/console"
export { ResendEmailProvider } from "./providers/resend"
export { AwsSesEmailProvider } from "./providers/ses"
export {
  wrapAdminOutboundHtml,
  wrapTransactionalHtml,
  wrapTransactionalText,
} from "./templates/layout"
export { resendEventToStatus, shouldApplyEmailStatusUpdate } from "./webhook-status"
export { verifyResendWebhook, type VerifiedResendWebhook } from "./webhook-verify"
export type { EmailJobStatus } from "./webhook-status"
export {
  EmailSendError,
  type EmailProvider,
  type EmailProviderName,
  type EmailServiceConfig,
  type NormalizedEmailError,
  type SendEmailInput,
  type SendEmailResult,
} from "./types"