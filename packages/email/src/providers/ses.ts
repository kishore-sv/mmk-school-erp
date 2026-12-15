import { EmailSendError } from "../types"
import type { EmailProvider, SendEmailInput, SendEmailResult } from "../types"

export class AwsSesEmailProvider implements EmailProvider {
  readonly name = "ses" as const

  async sendEmail(_message: SendEmailInput): Promise<SendEmailResult> {
    throw new EmailSendError({
      code: "PROVIDER_NOT_CONFIGURED",
      message: "Amazon SES is not configured yet. Set EMAIL_PROVIDER=resend or EMAIL_PROVIDER=console.",
      retryable: false,
    })
  }
}