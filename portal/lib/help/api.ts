import { portalApi } from "@/lib/api"

export type PortalHelpArticle = {
  id: string
  slug: string
  title: string
  summary: string
  readingMinutes: number
  categorySlug: string
  categoryTitle: string
  isFaq: boolean
  updatedAt: string
}

export type PortalHelpArticleDetail = PortalHelpArticle & {
  bodyMarkdown: string
  prerequisites: string | null
  related: PortalHelpArticle[]
}

export type PortalSupportContact = {
  email?: string
  phone?: string
  availability?: string
  message?: string
}

export type PortalHelpSummaryResponse = {
  categories: Array<{
    id: string
    slug: string
    title: string
    description: string | null
    articles: PortalHelpArticle[]
  }>
  faqs: PortalHelpArticle[]
  contact: PortalSupportContact
}

export type PortalHelpSummary = PortalHelpSummaryResponse

export function fetchHelpSummary() {
  return portalApi<PortalHelpSummaryResponse>("/help/summary")
}

export function searchHelpArticles(q: string) {
  const params = new URLSearchParams({ q })
  return portalApi<{ articles: PortalHelpArticle[] }>(`/help/search?${params}`)
}

export function fetchHelpArticle(slug: string) {
  return portalApi<{ article: PortalHelpArticleDetail }>(`/help/articles/${encodeURIComponent(slug)}`)
}

export function fetchSupportContact() {
  return portalApi<{ contact: PortalSupportContact }>("/help/support-contact")
}