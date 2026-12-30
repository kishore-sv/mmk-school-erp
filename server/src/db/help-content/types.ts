import type { HelpAudience } from "../schema"

export type ArticleSeed = {
  slug: string
  categorySlug: string
  title: string
  summary: string
  bodyMarkdown: string
  audiences: HelpAudience[]
  platforms: "web" | "mobile" | "both"
  readingMinutes: number
  isFaq?: boolean
  keywords?: string[]
  prerequisites?: string
  /** School Admin route to open the screen this article documents (e.g. /school-setup/profile). */
  moduleKey?: string
  published: boolean
}