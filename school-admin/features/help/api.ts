import { api } from "@/lib/api"

export type HelpArticleSummary = {
  id: string
  slug: string
  title: string
  summary: string
  readingMinutes: number
  categorySlug: string
  categoryTitle: string
  isFaq: boolean
  updatedAt: string
  appHref: string | null
}

export type HelpArticleDetail = HelpArticleSummary & {
  bodyMarkdown: string
  prerequisites: string | null
  related: HelpArticleSummary[]
}

export type HelpCategory = {
  id: string
  slug: string
  title: string
  description: string | null
  sortOrder: number
}

export type PlatformSupport = {
  email: string | null
  phone: string | null
  availability: string | null
}

export async function fetchHelpCategories() {
  return api<{ categories: HelpCategory[] }>("/help/categories")
}

export async function searchHelpArticles(q: string) {
  const params = new URLSearchParams({ q })
  return api<{ articles: HelpArticleSummary[] }>(`/help/search?${params}`)
}

export async function fetchRecentArticles() {
  return api<{ articles: HelpArticleSummary[] }>("/help/articles/recent")
}

export async function fetchArticlesByCategory(categorySlug: string) {
  const params = new URLSearchParams({ category: categorySlug })
  return api<{ articles: HelpArticleSummary[] }>(`/help/articles?${params}`)
}

export async function fetchFaqArticles() {
  const params = new URLSearchParams({ faq: "1" })
  return api<{ articles: HelpArticleSummary[] }>(`/help/articles?${params}`)
}

export async function fetchHelpArticle(slug: string) {
  return api<{ article: HelpArticleDetail }>(`/help/articles/${encodeURIComponent(slug)}`)
}

export async function fetchPlatformSupport() {
  return api<{ support: PlatformSupport }>("/help/platform-support")
}

export async function submitArticleFeedback(articleId: string, helpful: boolean, comment?: string) {
  return api<{ id: string }>(`/help/articles/${articleId}/feedback`, {
    method: "POST",
    body: JSON.stringify({ helpful, comment: comment ?? "" }),
  })
}