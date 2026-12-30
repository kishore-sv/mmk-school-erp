import { Resend } from "resend"

import { normalizeResendError } from "../errors"
import { EmailSendError } from "../types"
import type { EmailProvider, SendEmailInput, SendEmailResult } from "../types"

export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend" as const
  private readonly client: Resend

  constructor(apiKey: string) {
    this.client = new Resend(apiKey)
  }

  private toRecipients(input: SendEmailInput): string[] {
    const all = [input.to, ...(input.toList ?? [])].map((entry) => entry.trim()).filter(Boolean)
    return [...new Set(all)]
  }

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    const attachments = input.attachments?.map((file) => ({
      filename: file.filename,
      content: file.content,
    }))
    const { data, error } = await this.client.emails.send(
      {
        from: input.from,
        to: this.toRecipients(input),
        cc: input.cc?.length ? input.cc : undefined,
        bcc: input.bcc?.length ? input.bcc : undefined,
        subject: input.subject,
        html: input.html,
        text: input.text,
        replyTo: input.replyTo,
        attachments: attachments?.length ? attachments : undefined,
      },
      input.idempotencyKey ? { idempotencyKey: input.idempotencyKey.slice(0, 256) } : undefined,
    )
    if (error) {
      throw new EmailSendError(normalizeResendError(error))
    }
    return {
      accepted: true,
      provider: "resend",
      providerMessageId: data?.id ?? null,
    }
  }

  async sendBatch(inputs: SendEmailInput[]): Promise<SendEmailResult[]> {
    if (inputs.length === 0) {
      return []
    }
    if (inputs.length === 1) {
      return [await this.sendEmail(inputs[0]!)]
    }
    const from = inputs[0]!.from
    const replyTo = inputs[0]!.replyTo
    const { data, error } = await this.client.batch.send(
      inputs.map((input) => ({
        from: input.from || from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        replyTo: input.replyTo ?? replyTo,
      })),
    )
    if (error) {
      throw new EmailSendError(normalizeResendError(error))
    }
    const ids = data?.data ?? []
    return inputs.map((_, index) => ({
      accepted: true,
      provider: "resend" as const,
      providerMessageId: ids[index]?.id ?? null,
    }))
  }
}