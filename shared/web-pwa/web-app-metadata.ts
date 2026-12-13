const THEME_COLOR = "#1d4ed8"

export function webAppPageMetadata(shortName: string, themeColor: string = THEME_COLOR) {
  return {
    applicationName: shortName,
    manifest: "/manifest.webmanifest",
    themeColor,
    appleWebApp: {
      capable: true,
      title: shortName,
      statusBarStyle: "default" as const,
    },
  }
}