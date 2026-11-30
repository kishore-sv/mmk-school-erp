import { z } from "zod"

import { applyFcmCredentialAliases } from "./fcm-env"

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  REDIS_URL: z.string().min(1),
  POSTGRES_URL: z.string().min(1),
  EMAIL_PROVIDER: z.enum(["console", "ses"]).default("console"),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),
  PUSH_PROVIDER: z.enum(["console", "fcm"]).default("console"),
  FCM_PROJECT_ID: z.string().default(""),
  FCM_CLIENT_EMAIL: z.string().default(""),
  FCM_PRIVATE_KEY: z.string().default(""),
  PUSH_JOB_LEASE_MS: z.coerce.number().int().positive().default(120_000),
  PUSH_RECONCILE_INTERVAL_MS: z.coerce.number().int().positive().default(60_000),
})

export type Env = z.infer<typeof envSchema>

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(applyFcmCredentialAliases(source))
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
    throw new Error(`Invalid worker environment: ${details}`)
  }
  return parsed.data
}
