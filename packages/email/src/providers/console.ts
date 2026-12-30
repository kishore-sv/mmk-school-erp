import type { EmailProvider, SendEmailInput, SendEmailResult } from "../types"

export class ConsoleEmailProvider implements EmailProvider {
  readonly name = "console" as const

  async sendEmail(message: SendEmailInput): Promise<SendEmailResult> {
    console.log(
      JSON.stringify({
        time: new Date().toISOString(),
        level: "info",
        service: "email",
        message: "email preview (console provider, not delivered)",
        to: message.to,
        toList: message.toList,
        cc: message.cc,
        bcc: message.bcc,
        attachmentCount: message.attachments?.length ?? 0,
        subject: message.subject,
        from: message.from,
      }),
    )
    return { accepted: false, provider: "console", providerMessageId: null }
  }
}