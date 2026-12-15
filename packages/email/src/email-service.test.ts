import { expect, test } from "bun:test"

import { EmailService, validateEmailProviderConfig } from "./email-service"
import type { EmailProvider, SendEmailInput, SendEmailResult } from "./types"

class MockProvider implements EmailProvider {
  readonly name = "resend" as const
  readonly calls: SendEmailInput[] = []
  result: SendEmailResult = { accepted: true, provider: "resend", providerMessageId: "msg_1" }
  failWith?: Error

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    this.calls.push(input)
    if (this.failWith) {
      throw this.failWith
    }
    return this.result
  }
}

test("validateEmailProviderConfig rejects console in production", () => {
  expect(() =>
    validateEmailProviderConfig({ nodeEnv: "production", providerName: "console", from: "a@b.com" }),
  ).toThrow(/console/)
})

test("validateEmailProviderConfig requires resend api key", () => {
  expect(() =>
    validateEmailProviderConfig({ nodeEnv: "production", providerName: "resend", from: "MMK <a@b.com>" }),
  ).toThrow(/RESEND_API_KEY/)
})

test("EmailService passes idempotency key to provider", async () => {
  const provider = new MockProvider()
  const service = new EmailService(
    { providerName: "resend", from: "MMK <notify@test.com>", resendApiKey: "re_test" },
    provider,
  )
  await service.sendEmail({
    to: "parent@example.com",
    subject: "Hello",
    text: "text",
    html: "<p>text</p>",
    idempotencyKey: "otp/user-1",
  })
  expect(provider.calls[0]?.idempotencyKey).toBe("otp/user-1")
})