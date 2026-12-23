import { mobileApi } from "../api/client"
import type { PortalRole } from "../../types/portal"

export type HelpArticle = {
  id: string
  slug: string
  title: string
  summary: string
  readingMinutes: number
  categorySlug: string
  categoryTitle: string
  isFaq: boolean
}

export type HelpArticleDetail = HelpArticle & {
  bodyMarkdown: string
  prerequisites: string | null
  related: HelpArticle[]
}

export type SupportContact = {
  email?: string
  phone?: string
  availability?: string
  message?: string
}

export type HelpSummary = {
  categories: Array<{
    id: string
    slug: string
    title: string
    description: string | null
    articles: HelpArticle[]
  }>
  faqs: HelpArticle[]
  contact: SupportContact
}

const platformQuery = "platform=mobile"

const HELP_BASE = "/v1/mobile/portal/help"

export function fetchHelpSummary() {
  return mobileApi<HelpSummary>(`${HELP_BASE}/summary?${platformQuery}`)
}

export function searchHelp(q: string) {
  const params = new URLSearchParams({ q, platform: "mobile" })
  return mobileApi<{ articles: HelpArticle[] }>(`${HELP_BASE}/search?${params}`)
}

export function fetchHelpArticle(slug: string) {
  return mobileApi<{ article: HelpArticleDetail }>(
    `${HELP_BASE}/articles/${encodeURIComponent(slug)}?${platformQuery}`,
  )
}
