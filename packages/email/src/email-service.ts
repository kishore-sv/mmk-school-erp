import { createEmailProvider } from "./create-provider"
import type { EmailProvider } from "./types"
import type { EmailProviderName, EmailServiceConfig, SendEmailInput, SendEmailResult } from "./types"

export class EmailService {
  private readonly provider: EmailProvider
  private readonly from: string
  private readonly replyTo?: string

  constructor(config: EmailServiceConfig, provider?: EmailProvider) {
    this.from = config.from
    this.replyTo = config.replyTo?.trim() || undefined
    this.provider =
      provider ??
      createEmailProvider({
        name: config.providerName,
        resendApiKey: config.resendApiKey,
      })
  }

  get providerName(): EmailProviderName {
    return this.provider.name
  }

  async sendEmail(
    message: Omit<SendEmailInput, "from" | "replyTo"> & { from?: string; replyTo?: string },
  ): Promise<SendEmailResult> {
    return this.provider.sendEmail({
      from: message.from ?? this.from,
      replyTo: message.replyTo ?? this.replyTo,
      to: message.to,
      toList: message.toList,
      cc: message.cc,
      bcc: message.bcc,
      subject: message.subject,
      text: message.text,
      html: message.html,
      idempotencyKey: message.idempotencyKey,
      attachments: message.attachments,
    })
  }
}

export function validateEmailProviderConfig(input: {
  nodeEnv: string
  providerName: EmailProviderName
  from: string
  resendApiKey?: string
}): void {
  if (input.nodeEnv === "production" && input.providerName === "console") {
    throw new Error(
      "EMAIL_PROVIDER=console is not allowed in production. Set EMAIL_PROVIDER=resend for live delivery.",
    )
  }
  if (input.providerName === "resend") {
    if (!input.resendApiKey?.trim()) {
      throw new Error("RESEND_API_KEY is required when EMAIL_PROVIDER=resend.")
    }
    if (!input.from?.trim() || !input.from.includes("@")) {
      throw new Error("EMAIL_FROM must be a valid sender address when EMAIL_PROVIDER=resend.")
    }
  }
}