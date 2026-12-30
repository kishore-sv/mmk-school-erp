import type { HelpAudience } from "../../db/schema/help"

export type HelpClientPlatform = "web" | "mobile"

export type PortalHelpRole = "teacher" | "student" | "parent"

export function portalRoleToAudience(role: PortalHelpRole): HelpAudience {
  if (role === "teacher") return "portal_teacher"
  if (role === "student") return "portal_student"
  return "portal_parent"
}

export type PublicHelpArticleSummary = {
  id: string
  slug: string
  title: string
  summary: string
  readingMinutes: number
  categorySlug: string
  categoryTitle: string
  isFaq: boolean
  updatedAt: string
  /** School Admin screen path when this article maps to a module page. */
  appHref: string | null
}

export type PublicHelpArticleDetail = PublicHelpArticleSummary & {
  bodyMarkdown: string
  prerequisites: string | null
  related: PublicHelpArticleSummary[]
}

export type PublicSupportContact = {
  email?: string
  phone?: string
  availability?: string
  message?: string
}