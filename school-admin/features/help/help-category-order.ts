import { navigation } from "@/lib/navigation"

import type { HelpCategory } from "./help-api"

/** Help category slugs aligned to each School Admin sidebar module. */
const NAV_HREF_TO_HELP_CATEGORY_SLUGS: Record<string, readonly string[]> = {
  "/school-setup": ["admin-school-setup"],
  "/academic-management": ["admin-academic-management"],
  "/student-management": ["admin-student-management"],
  "/admission-management": ["admin-admissions"],
  "/teacher-management": ["admin-teacher-management"],
  "/parent-management": ["admin-parent-management"],
  "/timetable-management": ["admin-timetable"],
  "/attendance-management": ["admin-attendance"],
  "/examination-assessment": ["admin-examinations", "admin-report-cards"],
  "/learning-classroom": ["admin-learning"],
  "/fee-management": ["admin-fee-management"],
  "/transport-management": ["admin-transport"],
  "/notifications-communication": ["admin-communication"],
  "/reports-analytics": ["admin-reports"],
  "/admins": ["admin-security"],
  "/settings-permissions": ["admin-security"],
}

const FIRST_HELP_CATEGORY_SLUGS = ["admin-getting-started"] as const

/** Help categories without a matching sidebar module — shown after sidebar-aligned cards. */
const EXTRA_HELP_CATEGORY_SLUGS = [
  "admin-student-import",
  "admin-teacher-import",
  "admin-data-export",
  "admin-troubleshooting",
] as const

function sidebarHelpCategorySlugOrder(): string[] {
  const slugs: string[] = []
  const seen = new Set<string>()
  for (const section of navigation) {
    if (section.href === "/dashboard" || section.href === "/help") {
      continue
    }
    const mapped = NAV_HREF_TO_HELP_CATEGORY_SLUGS[section.href]
    if (!mapped) {
      continue
    }
    for (const slug of mapped) {
      if (!seen.has(slug)) {
        seen.add(slug)
        slugs.push(slug)
      }
    }
  }
  return slugs
}

export function sortHelpCategories(categories: HelpCategory[]): HelpCategory[] {
  const sidebarOrder = sidebarHelpCategorySlugOrder()
  const orderedSlugs = [...FIRST_HELP_CATEGORY_SLUGS, ...sidebarOrder, ...EXTRA_HELP_CATEGORY_SLUGS]
  const rank = new Map<string, number>()
  orderedSlugs.forEach((slug, index) => {
    if (!rank.has(slug)) {
      rank.set(slug, index)
    }
  })

  return [...categories].sort((a, b) => {
    const aRank = rank.get(a.slug)
    const bRank = rank.get(b.slug)
    if (aRank !== undefined && bRank !== undefined) {
      return aRank - bRank
    }
    if (aRank !== undefined) {
      return -1
    }
    if (bRank !== undefined) {
      return 1
    }
    return a.title.localeCompare(b.title)
  })
}