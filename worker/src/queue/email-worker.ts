import { RedisClient, SQL } from "bun"
import {
  EmailSendError,
  EmailService,
  wrapAdminOutboundHtml,
  wrapTransactionalHtml,
  wrapTransactionalText,
  type EmailProviderName,
} from "@mmk/email"

import { loadAttachmentsForComposedEmail } from "../email-attachments"
import { log } from "../logger"
import type { Env } from "../config/env"

type Priority = "critical" | "high" | "normal" | "low"

type JobPayload = {
  id: string
  emailJobId: string
  priority: Priority
  jobType: string
  to: string
  toList?: string[]
  subject: string
  text: string
  html: string
  idempotencyKey: string
  schoolId?: string | null
  attempt: number
  maxAttempts: number
  devOnlyOtp?: string
  from?: string
  replyTo?: string
  cc?: string[]
  bcc?: string[]
  composeOptions?: { skipTransactionalWrap?: boolean; composedEmailId?: string }
  attachmentUploadIds?: string[]
  correlationId?: string | null
}

const READY_KEY = "mmk:email:ready"
const PAYLOAD_PREFIX = "mmk:email:payload:"
const DEAD_KEY = "mmk:email:dead"
const RANK: Record<Priority, number> = { critical: 1, high: 2, normal: 3, low: 4 }

function score(priority: Priority, availableAt: number): number {
  return RANK[priority] * 1e15 + availableAt
}

function isRetryableError(error: unknown): boolean {
  if (error instanceof EmailSendError) {
    return error.normalized.retryable
  }
  return true
}

function jobStatusAfterSend(provider: EmailProviderName, accepted: boolean): "previewed" | "sent" | "failed" {
  if (provider === "console") {
    return "previewed"
  }
  return accepted ? "sent" : "failed"
}

export async function runEmailWorker(options: {
  redisUrl: string
  postgresUrl: string
  env: Env
  stopping: () => boolean
}): Promise<void> {
  const redis = new RedisClient(options.redisUrl)
  const sql = new SQL(options.postgresUrl)
  const email = new EmailService({
    providerName: options.env.EMAIL_PROVIDER,
    from: options.env.EMAIL_FROM,
    replyTo: options.env.EMAIL_REPLY_TO || undefined,
    resendApiKey: options.env.RESEND_API_KEY,
  })

  async function schoolNameForJob(schoolId: string | null | undefined): Promise<string | undefined> {
    if (!schoolId) {
      return undefined
    }
    const rows = await sql`select name from schools where id = ${schoolId}::uuid limit 1`
    const name = rows[0]?.name
    return typeof name === "string" ? name : undefined
  }

  async function once(): Promise<boolean> {
    const popped = await redis.send("ZPOPMIN", [READY_KEY])
    const values = Array.isArray(popped) ? popped : []
    if (values.length === 0) {
      return false
    }
    const id = String(values[0])
    const raw = await redis.get(PAYLOAD_PREFIX + id)
    if (!raw) {
      return true
    }
    const job = JSON.parse(raw) as JobPayload
    if (options.env.NODE_ENV === "development" && job.devOnlyOtp) {
      log("info", "development-only otp reference", { jobId: job.id, jobType: job.jobType })
    } else if (options.env.NODE_ENV !== "development" && job.devOnlyOtp) {
      delete job.devOnlyOtp
    }
    await sql`update email_jobs set status = 'processing', attempts = attempts + 1, updated_at = now() where id = ${job.emailJobId}::uuid`
    try {
      const schoolName = await schoolNameForJob(job.schoolId)
      const skipWrap = job.composeOptions?.skipTransactionalWrap === true
      const html = skipWrap
        ? wrapAdminOutboundHtml({ bodyHtml: job.html })
        : wrapTransactionalHtml({
            schoolName,
            bodyHtml: job.html,
            supportEmail: options.env.SUPPORT_EMAIL,
          })
      const text = skipWrap
        ? job.text
        : wrapTransactionalText({
            schoolName,
            bodyText: job.text,
            supportEmail: options.env.SUPPORT_EMAIL,
          })
      const composedEmailId =
        job.composeOptions?.composedEmailId ?? (job.correlationId?.trim() ? job.correlationId : null)
      const attachments = composedEmailId
        ? await loadAttachmentsForComposedEmail(sql, options.env, composedEmailId)
        : []
      const fromHeader = job.from?.trim() ? job.from : options.env.EMAIL_FROM
      const result = await email.sendEmail({
        from: fromHeader,
        replyTo: job.replyTo,
        to: job.to,
        toList: job.toList,
        cc: job.cc,
        bcc: job.bcc,
        subject: job.subject,
        text,
        html,
        idempotencyKey: job.idempotencyKey,
        attachments: attachments.length ? attachments : undefined,
      })
      const status = jobStatusAfterSend(result.provider, result.accepted)
      const invitation = status === "previewed" ? "previewed" : status === "sent" ? "sent" : "failed"
      const sentAt = status === "sent" ? new Date().toISOString() : null
      await sql`
        update email_jobs set
          status = ${status}::email_job_status,
          provider = ${result.provider},
          provider_message_id = ${result.providerMessageId},
          sender = ${fromHeader},
          sent_at = ${sentAt}::timestamptz,
          last_error = null,
          updated_at = now()
        where id = ${job.emailJobId}::uuid
      `
      if (composedEmailId && status === "sent" && result.providerMessageId) {
        await sql`
          update admin_composed_emails set
            status = 'sent'::admin_composed_email_status,
            resend_email_id = ${result.providerMessageId},
            sent_at = ${sentAt}::timestamptz,
            updated_at = now()
          where id = ${composedEmailId}::uuid
        `
      } else if (composedEmailId && status === "previewed") {
        await sql`
          update admin_composed_emails set
            status = 'previewed'::admin_composed_email_status,
            updated_at = now()
          where id = ${composedEmailId}::uuid
        `
      }
      if (job.jobType === "school.welcome") {
        await sql`update school_admin_accounts set invitation_delivery = ${invitation}::invitation_delivery_status, updated_at = now() where school_id = (select school_id from email_jobs where id = ${job.emailJobId}::uuid)`
      }
      await redis.del(PAYLOAD_PREFIX + id)
      log("info", "email job processed", {
        jobId: job.id,
        jobType: job.jobType,
        provider: result.provider,
        accepted: result.accepted,
        status,
        providerMessageId: result.providerMessageId,
      })
      return true
    } catch (error) {
      const message =
        error instanceof EmailSendError
          ? error.normalized.message
          : error instanceof Error
            ? error.message
            : "send failed"
      const retryable = isRetryableError(error)
      const nextAttempt = job.attempt + 1
      if (!retryable || nextAttempt >= job.maxAttempts) {
        await redis.send("LPUSH", [DEAD_KEY, id])
        await sql`update email_jobs set status = 'dead', last_error = ${message.slice(0, 500)}, updated_at = now() where id = ${job.emailJobId}::uuid`
        log("error", "email job dead-lettered", { jobId: job.id, retryable })
      } else {
        const delay = Math.min(60_000, 1000 * 2 ** nextAttempt)
        job.attempt = nextAttempt
        await redis.set(PAYLOAD_PREFIX + id, JSON.stringify(job))
        await redis.send("ZADD", [READY_KEY, String(score(job.priority, Date.now() + delay)), id])
        await sql`update email_jobs set status = 'queued', last_error = ${message.slice(0, 500)}, updated_at = now() where id = ${job.emailJobId}::uuid`
        log("warn", "email job retry scheduled", { jobId: job.id, attempt: nextAttempt })
      }
      return true
    }
  }

  const loops = Array.from({ length: options.env.WORKER_CONCURRENCY }, async () => {
    while (!options.stopping()) {
      const worked = await once().catch((error: unknown) => {
        log("error", "email worker iteration failed", { error: error instanceof Error ? error.name : "unknown" })
        return false
      })
      if (!worked) {
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
    }
  })
  await Promise.all(loops)
  redis.close()
}