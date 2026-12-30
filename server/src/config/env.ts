import { z } from "zod"

import { applyFcmCredentialAliases } from "./fcm-env"

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  POSTGRES_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default("redis://127.0.0.1:6379"),
  CORS_ORIGINS: z.string().default(""),
  STORAGE_PROVIDER: z.enum(["minio", "s3", "r2", "supabase"]),
  STORAGE_ENDPOINT: z.string().default(""),
  STORAGE_REGION: z.string().min(1).default("us-east-1"),
  STORAGE_BUCKET: z.string().min(1),
  STORAGE_ACCESS_KEY_ID: z.string().default(""),
  STORAGE_SECRET_ACCESS_KEY: z.string().default(""),
  STORAGE_FORCE_PATH_STYLE: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  STORAGE_PUBLIC_URL: z.string().default(""),
  PLATFORM_ACCESS_TOKEN_SECRET: z.string().min(32),
  SCHOOL_ACCESS_TOKEN_SECRET: z.string().min(32),
  SCHOOL_ADMIN_LOCAL_BASE_DOMAIN: z.string().min(1).default("localhost"),
  SCHOOL_PORTAL_LOCAL_BASE_DOMAIN: z.string().min(1).default("localhost"),
  SCHOOL_ADMIN_PRODUCTION_BASE_DOMAIN: z.string().min(1).default("admin.mmkerp.com"),
  SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN: z.string().min(1).default("mmkerp.com"),
  SCHOOL_ADMISSIONS_PRODUCTION_BASE_DOMAIN: z.string().min(1).default("admissions.mmkerp.com"),
  /** When set, School Admin “live site” URLs use https://{school-code}.{this} even if NODE_ENV is not production. */
  SCHOOL_ADMISSIONS_PUBLIC_BASE_DOMAIN: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim()
      return trimmed ? trimmed : undefined
    }),
  /** When set (e.g. mmkerp.com), mobile fee handoff links use https://{school-code}.{this} even in development. */
  SCHOOL_PORTAL_PUBLIC_BASE_DOMAIN: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim()
      return trimmed ? trimmed : undefined
    }),
  SCHOOL_ADMIN_LOCAL_PORT: z.coerce.number().int().positive().default(3001),
  SCHOOL_PORTAL_LOCAL_PORT: z.coerce.number().int().positive().default(3002),
  SCHOOL_ADMISSIONS_LOCAL_PORT: z.coerce.number().int().positive().default(3003),
  OTP_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
  PLATFORM_LOGIN_ATTEMPT_LIMIT: z.coerce.number().int().positive().default(10),
  PLATFORM_LOGIN_ATTEMPT_WINDOW_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(120),
  PLATFORM_LOGIN_RATE_LIMIT_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  EMAIL_PROVIDER: z.enum(["console", "resend", "ses"]).default("console"),
  EMAIL_FROM: z.string().min(3).default("MMK School ERP <noreply@mmkerp.com>"),
  EMAIL_REPLY_TO: z.string().default(""),
  RESEND_API_KEY: z.string().default(""),
  RESEND_WEBHOOK_SECRET: z.string().default(""),
  /** Comma-separated domains treated as send-eligible when Resend domain list API is unavailable. */
  EMAIL_DOMAIN_ALLOWLIST: z.string().default(""),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),
  SUPPORT_EMAIL: z.string().default("support@mmkerp.com"),
  SUPPORT_PHONE: z.string().default(""),
  SUPPORT_AVAILABILITY: z.string().default(""),
  SOCKET_IO_PATH: z.string().min(1).default("/socket.io"),
  SOCKET_PING_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),
  SOCKET_PING_INTERVAL_MS: z.coerce.number().int().positive().default(25_000),
  PUSH_PROVIDER: z.enum(["console", "fcm"]).default("console"),
  FCM_PROJECT_ID: z.string().default(""),
  FCM_CLIENT_EMAIL: z.string().default(""),
  FCM_PRIVATE_KEY: z.string().default(""),
  NOTIFICATION_INLINE_DELIVERY: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  NOTIFICATION_OUTBOX_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  NOTIFICATION_OUTBOX_POLL_MS: z.coerce.number().int().positive().default(1000),
  NOTIFICATION_OUTBOX_CONCURRENCY: z.coerce.number().int().positive().default(2),
  NOTIFICATION_OUTBOX_MAX_ATTEMPTS: z.coerce.number().int().positive().default(8),
  NOTIFICATION_OUTBOX_STALE_MS: z.coerce.number().int().positive().default(300_000),
  NOTIFICATION_PRESENCE_TTL_SECONDS: z.coerce.number().int().positive().default(120),
  NOTIFICATION_DELIVERY_ACK_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  PUSH_JOB_LEASE_MS: z.coerce.number().int().positive().default(120_000),
  /** 32-byte key (64-char hex or base64) for encrypting Paytm and other provider secrets. Required in production. */
  FEE_CREDENTIAL_ENCRYPTION_KEY: z.string().optional(),
  /** Public API origin returned to mobile for fee payment WebView (defaults to request host). */
  MOBILE_API_PUBLIC_BASE_URL: z.string().optional(),
  ADMISSION_PORTAL_REVALIDATE_URL: z.string().optional(),
  ADMISSION_PORTAL_REVALIDATE_SECRET: z.string().optional(),
  ADMISSION_PORTAL_PREVIEW_SECRET: z.string().optional(),
})

export type Env = z.infer<typeof envSchema>
export type StorageProviderName = Env["STORAGE_PROVIDER"]

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(applyFcmCredentialAliases(source))
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ")
    throw new Error(`Invalid server environment: ${details}`)
  }
  const env = parsed.data
  if (env.NODE_ENV === "production" && !source.FEE_CREDENTIAL_ENCRYPTION_KEY?.trim()) {
    throw new Error(
      "Invalid server environment: FEE_CREDENTIAL_ENCRYPTION_KEY is required in production for fee payment providers.",
    )
  }
  if (env.NODE_ENV === "production" && env.EMAIL_PROVIDER === "resend" && !env.RESEND_WEBHOOK_SECRET.trim()) {
    throw new Error(
      "Invalid server environment: RESEND_WEBHOOK_SECRET is required in production when EMAIL_PROVIDER=resend.",
    )
  }
  return env
}
