import { Resend } from "resend"

import { env } from "../../../config"
import { ApiError } from "../errors"

export type EligibleDomain = {
  name: string
  status: "verified" | "not_verified" | "pending" | "unknown"
  canSend: boolean
}

function allowlistFromEnv(): string[] {
  return env.EMAIL_DOMAIN_ALLOWLIST.split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
}

function mapResendStatus(status: string | undefined): EligibleDomain["status"] {
  if (!status) {
    return "unknown"
  }
  const normalized = status.toLowerCase()
  if (normalized === "verified") {
    return "verified"
  }
  if (normalized === "pending" || normalized === "not_started") {
    return "pending"
  }
  return "not_verified"
}

export async function listEligibleDomains(): Promise<{
  domains: EligibleDomain[]
  source: "resend" | "allowlist" | "none"
}> {
  const apiKey = env.RESEND_API_KEY.trim()
  if (apiKey) {
    try {
      const resend = new Resend(apiKey)
      const result = await resend.domains.list()
      const data = result.data?.data ?? []
      if (data.length > 0) {
        return {
          source: "resend",
          domains: data.map((row) => {
            const status = mapResendStatus(row.status)
            return {
              name: row.name,
              status,
              canSend: status === "verified",
            }
          }),
        }
      }
    } catch {
      // fall through to allowlist
    }
  }

  const allowlist = allowlistFromEnv()
  if (allowlist.length > 0) {
    return {
      source: "allowlist",
      domains: allowlist.map((name) => ({
        name,
        status: "verified" as const,
        canSend: true,
      })),
    }
  }

  return { source: "none", domains: [] }
}

export async function assertDomainCanSend(domain: string): Promise<EligibleDomain> {
  const normalized = domain.trim().toLowerCase()
  const { domains } = await listEligibleDomains()
  const match = domains.find((row) => row.name.toLowerCase() === normalized)
  if (!match) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "This domain is not configured for sending. Verify it in Resend or add it to the server allowlist.",
    )
  }
  if (!match.canSend) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      `The domain ${match.name} is not verified for sending yet (${match.status}).`,
    )
  }
  return match
}