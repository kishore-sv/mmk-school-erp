import { navigation } from "./navigation"

export type Crumb = { label: string; href?: string }

export function crumbsForPath(pathname: string): Crumb[] {
  if (pathname === "/dashboard" || pathname === "/") {
    return [{ label: "Dashboard" }]
  }
  if (pathname.startsWith("/account/password")) {
    return [
      { label: "Dashboard", href: "/dashboard" },
      { label: "Change password" },
    ]
  }
  if (pathname.startsWith("/notifications")) {
    return [
      { label: "Dashboard", href: "/dashboard" },
      { label: "Notifications" },
    ]
  }
  if (pathname.startsWith("/login")) {
    return [{ label: "Sign in" }]
  }

  const parts = pathname.split("/").filter(Boolean)
  const modulePath = `/${parts[0] ?? ""}`
  const section = navigation.find((item) => item.href === modulePath)
  if (!section) {
    return [{ label: "Page not found" }]
  }
  if (parts.length === 1) {
    return [
      { label: "Dashboard", href: "/dashboard" },
      { label: section.title },
    ]
  }

  const itemPath = `/${parts[0]}/${parts[1]}`
  const item = section.items.find((entry) => entry.href === itemPath)
  if (!item) {
    return [
      { label: "Dashboard", href: "/dashboard" },
      { label: section.title, href: section.href },
      { label: "Page not found" },
    ]
  }
  return [
    { label: "Dashboard", href: "/dashboard" },
    { label: section.title, href: section.href },
    { label: item.title },
  ]
}