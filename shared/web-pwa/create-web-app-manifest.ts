export type WebAppManifestOptions = {
  name: string
  shortName: string
  description: string
  startUrl?: string
  id?: string
  themeColor?: string
  backgroundColor?: string
  locale?: string
}

export type WebAppManifest = {
  name: string
  short_name: string
  description: string
  id: string
  start_url: string
  scope: string
  display: "standalone"
  display_override: ("standalone" | "minimal-ui" | "browser")[]
  orientation: "any"
  background_color: string
  theme_color: string
  lang: string
  dir: "ltr"
  categories: string[]
  icons: {
    src: string
    sizes: string
    type: string
    purpose?: "any" | "maskable"
  }[]
}

const pwaIcons: WebAppManifest["icons"] = [
  {
    src: "/icons/icon-192.png",
    sizes: "192x192",
    type: "image/png",
    purpose: "any",
  },
  {
    src: "/icons/icon-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "any",
  },
  {
    src: "/icons/icon-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
]

export function createWebAppManifest(options: WebAppManifestOptions): WebAppManifest {
  return {
    name: options.name,
    short_name: options.shortName,
    description: options.description,
    id: options.id ?? "/",
    start_url: options.startUrl ?? "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui", "browser"],
    orientation: "any",
    background_color: options.backgroundColor ?? "#ffffff",
    theme_color: options.themeColor ?? "#1d4ed8",
    lang: options.locale ?? "en-IN",
    dir: "ltr",
    categories: ["education", "business"],
    icons: pwaIcons,
  }
}