import { ConsoleEmailProvider } from "./providers/console"
import { ResendEmailProvider } from "./providers/resend"
import { AwsSesEmailProvider } from "./providers/ses"
import { EmailSendError } from "./types"
import type { EmailProvider, EmailProviderName } from "./types"

export type CreateEmailProviderInput = {
  name: EmailProviderName
  resendApiKey?: string
}

export function createEmailProvider(input: CreateEmailProviderInput): EmailProvider {
  if (input.name === "resend") {
    const key = input.resendApiKey?.trim()
    if (!key) {
      throw new EmailSendError({
        code: "MISSING_CONFIG",
        message: "RESEND_API_KEY is required when EMAIL_PROVIDER=resend.",
        retryable: false,
      })
    }
    return new ResendEmailProvider(key)
  }
  if (input.name === "ses") {
    return new AwsSesEmailProvider()
  }
  return new ConsoleEmailProvider()
}