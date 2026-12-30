/** Article slug order for School Setup — matches the School Setup sidebar. */
export const SCHOOL_SETUP_ARTICLE_SLUG_ORDER = [
  "admin-configure-school-profile",
  "admin-academic-years",
  "admin-shifts-working-days",
  "admin-school-calendar",
  "admin-configure-help-support-contact",
] as const

export function sortSchoolSetupArticles<T extends { slug: string }>(articles: T[]): T[] {
  const order = new Map(SCHOOL_SETUP_ARTICLE_SLUG_ORDER.map((slug, index) => [slug, index]))
  return [...articles].sort((a, b) => {
    const aIndex = order.get(a.slug as (typeof SCHOOL_SETUP_ARTICLE_SLUG_ORDER)[number])
    const bIndex = order.get(b.slug as (typeof SCHOOL_SETUP_ARTICLE_SLUG_ORDER)[number])
    if (aIndex !== undefined && bIndex !== undefined) {
      return aIndex - bIndex
    }
    if (aIndex !== undefined) return -1
    if (bIndex !== undefined) return 1
    return a.slug.localeCompare(b.slug)
  })
}