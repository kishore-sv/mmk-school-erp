import type { MetadataRoute } from "next"

/** AI and answer-engine crawlers explicitly allowed on public marketing pages. */
const AI_CRAWLERS = [
  "GPTBot",
  "Google-Extended",
  "CCBot",
  "ClaudeBot",
  "anthropic-ai",
  "Bytespider",
  "meta-externalagent",
  "FacebookBot",
  "Googlebot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Applebot-Extended",
] as const

export function productionIndexingRules(): MetadataRoute.Robots["rules"] {
  return [
    { userAgent: "*", allow: "/" },
    ...AI_CRAWLERS.map((userAgent) => ({
      userAgent,
      allow: "/" as const,
    })),
  ]
}