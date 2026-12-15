import type { CSSProperties } from "react"

import type { PublicSiteTheme } from "./types"

export function themeStyleVars(theme: PublicSiteTheme): Record<string, string> {
  const vars: Record<string, string> = {
    "--primary": theme.primary,
    "--secondary": theme.secondary ?? theme.muted,
    "--accent": theme.accent,
    "--muted": theme.muted,
  }
  if (theme.background) {
    vars["--background"] = theme.background
  }
  if (theme.foreground) {
    vars["--foreground"] = theme.foreground
  }
  if (theme.mutedForeground) {
    vars["--muted-foreground"] = theme.mutedForeground
  }
  if (theme.border) {
    vars["--border"] = theme.border
  }
  if (theme.card) {
    vars["--card"] = theme.card
  }
  if (theme.destructive) {
    vars["--destructive"] = theme.destructive
  }
  vars["--sidebar-primary"] = theme.primary
  vars["--ring"] = theme.primary
  return vars
}

export function themeStyleProps(theme: PublicSiteTheme): CSSProperties {
  return themeStyleVars(theme) as CSSProperties
}