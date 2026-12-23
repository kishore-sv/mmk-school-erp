import { resourceForHref } from "./permission-resources"

export type ClientAuthorization = {
  isSuperAdmin: boolean
  roleId: string | null
  roleName: string | null
  revision: number
  pages: Record<string, { read: boolean; write: boolean }>
  actions: string[]
}

const UNIVERSAL_READ_HREFS = new Set(["/help"])

/** Page read granted when the mapped resource or any alias has read access. */
const PAGE_READ_ALIASES: Record<string, readonly string[]> = {
  "reports.analytics": ["reports.catalogue"],
  "reports.catalogue": ["reports.analytics"],
}

export function canReadPage(authorization: ClientAuthorization | null | undefined, href: string): boolean {
  if (!authorization) {
    return false
  }
  const normalized = href.endsWith("/") && href.length > 1 ? href.slice(0, -1) : href
  if (UNIVERSAL_READ_HREFS.has(normalized)) {
    return true
  }
  if (authorization.isSuperAdmin) {
    return true
  }
  const key = resourceForHref(href)
  if (!key) {
    return false
  }
  if (authorization.pages[key]?.read) {
    return true
  }
  const aliases = PAGE_READ_ALIASES[key]
  return aliases?.some((alias) => authorization.pages[alias]?.read) ?? false
}

export function canWritePage(authorization: ClientAuthorization | null | undefined, resourceKey: string): boolean {
  if (!authorization) {
    return false
  }
  if (authorization.isSuperAdmin) {
    return true
  }
  const page = authorization.pages[resourceKey]
  return Boolean(page?.read && page?.write)
}