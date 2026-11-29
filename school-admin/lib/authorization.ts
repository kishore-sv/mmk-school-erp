import { resourceForHref } from "./permission-resources"

export type ClientAuthorization = {
  isSuperAdmin: boolean
  roleId: string | null
  roleName: string | null
  revision: number
  pages: Record<string, { read: boolean; write: boolean }>
  actions: string[]
}

export function canReadPage(authorization: ClientAuthorization | null | undefined, href: string): boolean {
  if (!authorization) {
    return false
  }
  if (authorization.isSuperAdmin) {
    return true
  }
  const key = resourceForHref(href)
  if (!key) {
    return false
  }
  return Boolean(authorization.pages[key]?.read)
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