import type { PublicSiteNavItem, PublicSitePageId, PublicSitePublishedWebsite } from "./types"

const PATHS: Record<PublicSitePageId, string> = {
  home: "/",
  about: "/about",
  academics: "/academics",
  facilities: "/facilities",
  gallery: "/gallery",
  admissions: "/admissions",
  contact: "/contact",
}

export function pagePath(pageId: PublicSitePageId): string {
  return PATHS[pageId]
}

export function visibleNavigation(website: PublicSitePublishedWebsite): PublicSiteNavItem[] {
  return website.navigation.filter((item) => {
    if (item.pageId === "home" || item.pageId === "contact") {
      return item.enabled !== false
    }
    return item.enabled !== false && website.pages[item.pageId]?.enabled !== false
  })
}

export function pageEnabled(website: PublicSitePublishedWebsite, pageId: PublicSitePageId): boolean {
  if (pageId === "home" || pageId === "contact") {
    return true
  }
  return website.pages[pageId]?.enabled !== false
}

export function sitemapPaths(website: PublicSitePublishedWebsite): string[] {
  const paths: string[] = []
  for (const item of website.navigation) {
    if (!item.enabled) {
      continue
    }
    if (!pageEnabled(website, item.pageId)) {
      continue
    }
    paths.push(pagePath(item.pageId))
  }
  return [...new Set(paths)]
}