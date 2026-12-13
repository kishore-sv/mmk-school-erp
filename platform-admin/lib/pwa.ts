import type { Metadata } from "next"

const THEME_COLOR = "#1d4ed8"

const pwaIcons = [
  { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" as const },
  { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" as const },
  { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" as const },
]

export function createWebAppManifest(options: {
  name: string
  shortName: string
  description: string
  startUrl?: string
  id?: string
  themeColor?: string
  backgroundColor?: string
  locale?: string
}) {
  return {
    name: options.name,
    short_name: options.shortName,
    description: options.description,
    id: options.id ?? "/",
    start_url: options.startUrl ?? "/",
    scope: "/",
    display: "standalone" as const,
    display_override: ["standalone", "minimal-ui", "browser"] as const,
    orientation: "any" as const,
    background_color: options.backgroundColor ?? "#ffffff",
    theme_color: options.themeColor ?? THEME_COLOR,
    lang: options.locale ?? "en-IN",
    dir: "ltr" as const,
    categories: ["education", "business"],
    icons: pwaIcons,
  }
}

export function webAppPageMetadata(shortName: string, themeColor: string = THEME_COLOR): Pick<
  Metadata,
  "applicationName" | "manifest" | "themeColor" | "appleWebApp"
> {
  return {
    applicationName: shortName,
    manifest: "/manifest.webmanifest",
    themeColor,
    appleWebApp: {
      capable: true,
      title: shortName,
      statusBarStyle: "default",
    },
  }
}