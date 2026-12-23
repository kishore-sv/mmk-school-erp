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

export function fetchHelpSummary() {
  return mobileApi<HelpSummary>(`/portal/help/summary?${platformQuery}`)
}

export function searchHelp(q: string) {
  const params = new URLSearchParams({ q, platform: "mobile" })
  return mobileApi<{ articles: HelpArticle[] }>(`/portal/help/search?${params}`)
}

export function fetchHelpArticle(slug: string) {
  return mobileApi<{ article: HelpArticleDetail }>(
    `/portal/help/articles/${encodeURIComponent(slug)}?${platformQuery}`,
  )
}
