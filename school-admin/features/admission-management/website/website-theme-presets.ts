export type WebsiteThemePreset = {
  id: string
  name: string
  /** Shown on the preset swatch (any valid CSS color). */
  preview: string
  theme: {
    primary: string
    secondary: string
    accent: string
    muted: string
    background: string
    foreground: string
    mutedForeground?: string
  }
}

export const WEBSITE_THEME_PRESETS: WebsiteThemePreset[] = [
  {
    id: "classic-blue",
    name: "Classic blue",
    preview: "oklch(0.45 0.12 250)",
    theme: {
      primary: "oklch(0.45 0.12 250)",
      secondary: "oklch(0.55 0.08 250)",
      accent: "oklch(0.55 0.08 250)",
      muted: "oklch(0.97 0.01 250)",
      background: "oklch(0.99 0.005 250)",
      foreground: "oklch(0.2 0.02 250)",
      mutedForeground: "oklch(0.45 0.02 250)",
    },
  },
  {
    id: "school-red",
    name: "School red",
    preview: "#c62828",
    theme: {
      primary: "#c62828",
      secondary: "#8e0000",
      accent: "#e53935",
      muted: "oklch(0.97 0.01 25)",
      background: "oklch(0.99 0.005 25)",
      foreground: "oklch(0.2 0.02 25)",
      mutedForeground: "oklch(0.45 0.03 25)",
    },
  },
  {
    id: "forest-green",
    name: "Forest green",
    preview: "#2e7d32",
    theme: {
      primary: "#2e7d32",
      secondary: "#1b5e20",
      accent: "#43a047",
      muted: "oklch(0.97 0.02 145)",
      background: "oklch(0.99 0.01 145)",
      foreground: "oklch(0.22 0.03 145)",
      mutedForeground: "oklch(0.42 0.04 145)",
    },
  },
  {
    id: "royal-navy",
    name: "Royal navy",
    preview: "#1a237e",
    theme: {
      primary: "#1a237e",
      secondary: "#283593",
      accent: "#3949ab",
      muted: "oklch(0.96 0.02 265)",
      background: "oklch(0.99 0.005 265)",
      foreground: "oklch(0.18 0.04 265)",
      mutedForeground: "oklch(0.42 0.03 265)",
    },
  },
  {
    id: "maroon-gold",
    name: "Maroon & gold",
    preview: "#6a1b1a",
    theme: {
      primary: "#6a1b1a",
      secondary: "#4a0e0e",
      accent: "#c9a227",
      muted: "oklch(0.97 0.02 55)",
      background: "oklch(0.99 0.008 55)",
      foreground: "oklch(0.2 0.03 55)",
      mutedForeground: "oklch(0.45 0.03 55)",
    },
  },
  {
    id: "teal-modern",
    name: "Teal modern",
    preview: "#00695c",
    theme: {
      primary: "#00695c",
      secondary: "#004d40",
      accent: "#00897b",
      muted: "oklch(0.97 0.02 180)",
      background: "oklch(0.99 0.008 180)",
      foreground: "oklch(0.2 0.03 180)",
      mutedForeground: "oklch(0.42 0.03 180)",
    },
  },
]

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

export function colorForNativePicker(value: string | undefined): string {
  if (value && HEX_RE.test(value.trim())) {
    const hex = value.trim()
    if (hex.length === 4) {
      const r = hex[1]
      const g = hex[2]
      const b = hex[3]
      return `#${r}${r}${g}${g}${b}${b}`
    }
    return hex
  }
  return "#6366f1"
}

export function isHexColor(value: string | undefined): boolean {
  return Boolean(value && HEX_RE.test(value.trim()))
}